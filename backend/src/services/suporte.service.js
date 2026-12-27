/**
 * Suporte da NF: o NeuraBot da própria NeuraField responde primeiro (24 h, na hora); quando o cliente
 * pede uma pessoa ou o bot não sabe, abre um chamado e avisa a equipe por e-mail.
 *
 * O bot é o NeuraBot da conta SUPORTE_USUARIO_ID, configurado no NeuraManager com a base de conhecimento de
 * docs/SUPORTE.md. Use uma conta só para isso, com o cargo "membro" e FORA de OWNER_EMAILS: conta de OWNER_EMAILS não tem
 * limite de IA, e este chat é aberto a qualquer visitante. Sem o bot (ou com a neura-api fora), responde o FAQ abaixo.
 */
const crypto = require('crypto');
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const neuraflow = require('./neuraflow.service');
const emailService = require('./email.service');
const contadores = require('./contadores.service');

/** Respostas de IA por dia. Passou disso, o chat continua funcionando com o FAQ (que não gasta nada). */
const TETO_IA = { visitantes: 200, porVisitante: 40, porCliente: 60 };

// A primeira que combinar responde: "cancelar meu plano" precisa vir antes de "plano"
const FAQ = [
  { chaves: ['cancel', 'reembolso', 'estorno', 'desistir', 'dinheiro de volta'],
    resposta: 'Abra Conta → Pedidos e pagamentos. "Cancelar assinatura" para as próximas cobranças, e o acesso continua até o fim do período pago. Até 7 dias depois da compra, "Desistir" pede o dinheiro de volta. Se preferir, toque em "Falar com a equipe".' },
  { chaves: ['confirmar e-mail', 'confirmar email', 'link de confirmação', 'e-mail de confirmação', 'email de confirmacao', 'não recebi o e-mail', 'nao recebi o email', 'nao recebi o link', 'verificar e-mail', 'verificar email'],
    resposta: 'No cadastro mandamos um link para confirmar seu e-mail (vale 24 horas). Não chegou? Veja a caixa de spam e use "Reenviar link" no aviso do topo do site ou em Configurações → Perfil.' },
  { chaves: ['termos', 'privacidade', 'lgpd', 'dados pessoais', 'excluir conta', 'apagar conta', 'arrependimento'],
    resposta: 'Os Termos de Uso e a Política de Privacidade ficam no rodapé do site (/termos e /privacidade). Você baixa seus dados em Configurações → Privacidade e segurança e exclui a conta no fim da página Configurações → Perfil. Para outro direito da LGPD, toque em "Falar com a equipe".' },
  { chaves: ['preco', 'preço', 'plano', 'valor', 'custa', 'essencial', 'core'],
    resposta: 'Temos dois planos com os três produtos: Essencial (R$ 69,90/mês, limites para começar) e Core (R$ 149,90/mês, mais limite, memória integrada entre as IAs e automações). No anual você economiza 17%, e a primeira compra tem 20% de desconto. Compare na página Planos.' },
  { chaves: ['pagamento', 'pagar', 'pix', 'boleto', 'cartao', 'cartão', 'cobranca', 'cobrança'],
    resposta: 'Você escolhe na hora de pagar. No cartão de crédito, o plano renova sozinho até você cancelar. Com Pix, boleto ou cartão, também dá para pagar só um período, que não renova. O pagamento é feito no site, pelo Mercado Pago, e o acesso é liberado assim que ele é aprovado (o boleto leva até 3 dias úteis).' },
  { chaves: ['senha', 'login', 'entrar', 'acesso', '2fa', 'codigo', 'código', 'passkey'],
    resposta: 'Para recuperar a senha, use "Esqueci minha senha" na tela de login. Se perdeu o app do código de duas etapas, entre com um dos códigos de recuperação que você guardou.' },
  { chaves: ['bot', 'whatsapp', 'telegram', 'atendente'],
    resposta: 'O NeuraBot responde seus clientes no chat do seu site e no Telegram. O WhatsApp entra quando a Meta liberar o nosso acesso. Para configurar, abra NeuraManager → NeuraBot → Canais.' },
  { chaves: ['planilha', 'sheet', 'excel', 'csv', 'dados'],
    resposta: 'A NeuraSheet fica no NeuraManager: envie, edite ou peça para a Neura criar planilhas, analisar e gerar relatórios. Em Conexões você pode receber dados do seu site automaticamente.' },
  { chaves: ['post', 'instagram', 'tiktok', 'wave', 'divulgar'],
    resposta: 'A NeuraWave cria ideias, legendas e hashtags e organiza os posts num calendário, em NeuraManager → NeuraWave. A publicação automática no Instagram e no TikTok entra quando as redes liberarem o nosso acesso. Até lá, você copia o post pronto e publica pelo aplicativo.' },
  { chaves: ['teste gratis', 'teste grátis', 'gratis', 'grátis', 'testar', 'trial', 'experimentar'],
    resposta: 'Temos 7 dias grátis do plano Core, sem cartão, uma vez por conta. Antes, confirme seu e-mail pelo link que mandamos no cadastro. Depois é só abrir a página Planos e tocar em "Começar teste grátis". Quando acaba, a IA pausa e nada do que você criou é apagado.' },
  { chaves: ['autenticador', 'duas etapas', '2fa', 'google authenticator'],
    resposta: 'A verificação em duas etapas é opcional, mas recomendada. Ligue em Configurações → Privacidade e segurança. Você precisa de um app autenticador grátis no celular (Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis); os links estão na própria página. Guarde os códigos de recuperação que aparecem no final.' },
  { chaves: ['neuraflow'],
    resposta: 'A NeuraFlow é o sistema de automação da NeuraField. É de onde vêm os nossos produtos: NeuraBot, NeuraSheet e NeuraWave.' },
  { chaves: ['parceiro', 'parceria', 'trabalhar', 'vaga', 'colaborar', 'colaborador'],
    resposta: 'Que bom! Para parcerias, use "Seja parceiro" no rodapé do site. Para trabalhar ou colaborar com a NF, use "Trabalhe com a gente".' },
  { chaves: ['neurafield', 'quem sao', 'o que e a nf', 'empresa', 'sobre voces', 'sobre a nf'],
    resposta: 'A NeuraField (NF) cria soluções com inteligência artificial e automação para simplificar o dia a dia de pessoas e empresas. Nossos produtos (NeuraBot, NeuraSheet e NeuraWave) trabalham juntos, com uma IA que lembra do seu negócio. Tecnologia inteligente. Soluções reais. Possibilidades infinitas.' },
];

const normalizar = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function respostaFaq(mensagem) {
  const m = normalizar(mensagem);
  if (/(humano|pessoa|atendente de verdade|falar com alguem)/.test(m)) {
    return { resposta: 'Claro! Vou passar para a nossa equipe, que responde por e-mail.', transferir: true };
  }
  const achado = FAQ.find((f) => f.chaves.some((c) => m.includes(normalizar(c))));
  if (achado) return { resposta: achado.resposta, transferir: Boolean(achado.humano) };
  return { resposta: 'Não tenho certeza sobre isso. Toque em "Falar com a equipe" e uma pessoa responde por e-mail.', transferir: false };
}

async function contaSuporte() {
  if (!env.SUPORTE_USUARIO_ID) return null;
  return users.findById(env.SUPORTE_USUARIO_ID).catch(() => null);
}

/**
 * Abre (ou complementa) o chamado da conversa. A equipe recebe e-mail quando o chamado é novo, quando volta a abrir e
 * quando a pessoa enfim deixa o contato; mensagens seguidas no mesmo chamado não viram um e-mail cada.
 */
async function abrirChamado({ conversaId, usuario, email, resumo }) {
  const contato = email || usuario?.email || null;
  const { id, avisar } = await db.transaction(async (tx) => {
    const { rows: [antes] } = await tx.query('SELECT status, email FROM support_tickets WHERE conversa_id = $1 FOR UPDATE', [conversaId]);
    const { rows } = await tx.query(
      `INSERT INTO support_tickets (conversa_id, user_id, email, resumo) VALUES ($1, $2, $3, $4)
       ON CONFLICT (conversa_id) DO UPDATE SET resumo = right(support_tickets.resumo || E'\n' || EXCLUDED.resumo, 12000),
         email = COALESCE(EXCLUDED.email, support_tickets.email), status = 'aberto'
       RETURNING id`,
      [conversaId, usuario?.id || null, contato, resumo.slice(0, 4000)]);
    return { id: rows[0].id, avisar: !antes || antes.status !== 'aberto' || (!antes.email && Boolean(contato)) };
  });
  if (avisar) {
    for (const admin of env.ADMIN_EMAILS) {
      emailService.enviarChamadoSuporte(admin, { email: contato, resumo }).catch(() => {});
    }
  }
  return id;
}

/** Ainda pode gastar IA hoje? Conta por visitante (o IP, em resumo) e no total; o cliente logado tem a conta dele. */
async function dentroDoTeto(usuario, ip) {
  if (usuario) return await contadores.contar(`suporte_ia:${usuario.id}`) <= TETO_IA.porCliente;
  const quem = crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 24);
  return await contadores.contar(`suporte_ia:ip:${quem}`) <= TETO_IA.porVisitante
    && await contadores.contar('suporte_ia:visitantes') <= TETO_IA.visitantes;
}

/** Responde uma mensagem do chat de suporte. */
exports.responder = async ({ mensagem, conversaId, usuario, email, ip }) => {
  const conta = await contaSuporte();
  let r = null;
  if (conta && await dentroDoTeto(usuario, ip)) {
    try {
      const resp = await neuraflow.chamar('POST', '/v1/bot/chat', {
        user: conta, produtos: await users.productSlugs(conta.id),
        corpo: { mensagem: usuario ? `[cliente logado: ${usuario.nome}] ${mensagem}` : mensagem, conversa_id: `sup-${conversaId}` },
        tempo: 12_000,   // a neura-api pode estar acordando: ninguém espera um minuto num chat
      });
      r = { resposta: resp.resposta, transferir: resp.transferir_para_humano, fonte: 'neurabot' };
    } catch (err) {
      console.warn('Suporte: NeuraBot indisponível, usando FAQ:', err.message);
    }
  }
  if (!r) r = { ...respostaFaq(mensagem), fonte: 'faq' };
  // Sem contato, o chamado não teria para onde responder: a tela pede o e-mail e só então abre o chamado
  if (r.transferir && !email && !usuario) return { resposta: r.resposta, transferido: false, precisaEmail: true, chamado: null, fonte: r.fonte };
  let chamado = null;
  if (r.transferir) {
    chamado = await abrirChamado({ conversaId, usuario, email, resumo: `Cliente: ${mensagem}\nBot: ${r.resposta}` });
  }
  return { resposta: r.resposta, transferido: Boolean(r.transferir), precisaEmail: false, chamado, fonte: r.fonte };
};

exports.abrirChamado = abrirChamado;
exports.respostaFaq = respostaFaq;
