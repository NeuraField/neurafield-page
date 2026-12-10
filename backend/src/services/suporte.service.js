/**
 * Suporte da NF: o NeuraBot da própria NeuraField responde primeiro (24 h, na hora); quando o cliente
 * pede uma pessoa ou o bot não sabe, abre um chamado e avisa a equipe por e-mail.
 *
 * O bot é o NeuraBot da conta SUPORTE_USUARIO_ID (uma conta OWNER_EMAILS da NF), configurado no NeuraManager
 * com a base de conhecimento de docs/SUPORTE.md. Sem ele (ou com a neura-api fora do ar), responde o FAQ abaixo.
 */
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const neuraflow = require('./neuraflow.service');
const emailService = require('./email.service');

const FAQ = [
  { chaves: ['confirmar e-mail', 'confirmar email', 'link de confirmação', 'e-mail de confirmação', 'email de confirmacao', 'não recebi o e-mail', 'nao recebi o email', 'nao recebi o link', 'verificar e-mail', 'verificar email'],
    resposta: 'No cadastro mandamos um link para confirmar seu e-mail (vale 24 horas). Não chegou? Veja a caixa de spam e use "Reenviar link" no aviso do topo do site ou em Configurações → Perfil.' },
  { chaves: ['termos', 'privacidade', 'lgpd', 'dados pessoais', 'excluir conta', 'apagar conta', 'arrependimento'],
    resposta: 'Os Termos de Uso e a Política de Privacidade ficam no rodapé do site (/termos e /privacidade). Você pode baixar seus dados em Privacidade e segurança. Para excluir a conta ou exercer outro direito da LGPD, vou passar você para a equipe.', humano: true },
  { chaves: ['preco', 'preço', 'plano', 'valor', 'custa', 'essencial', 'core'],
    resposta: 'Temos dois planos com os três produtos: Essencial (R$ 69,90/mês, limites para começar) e Core (R$ 149,90/mês, mais limite, memória integrada entre as IAs e automações). No anual você economiza 17%, e a primeira compra tem 20% de desconto. Veja em Conta → Planos.' },
  { chaves: ['pagamento', 'pagar', 'pix', 'boleto', 'cartao', 'cartão', 'cobranca', 'cobrança'],
    resposta: 'Aceitamos cartão, Pix e boleto pelo Mercado Pago, direto no site. O produto é liberado assim que o pagamento é aprovado (Pix e cartão costumam ser na hora).' },
  { chaves: ['senha', 'login', 'entrar', 'acesso', '2fa', 'codigo', 'código', 'passkey'],
    resposta: 'Para recuperar a senha, use "Esqueci minha senha" na tela de login. Se perdeu o app do código de duas etapas, entre com um dos códigos de recuperação que você guardou.' },
  { chaves: ['bot', 'whatsapp', 'telegram', 'atendente'],
    resposta: 'O NeuraBot responde seus clientes no WhatsApp e no Telegram. Depois da compra, conecte a conta em NeuraManager → NeuraBot → Canais.' },
  { chaves: ['planilha', 'sheet', 'excel', 'csv', 'dados'],
    resposta: 'A NeuraSheet fica no NeuraManager: envie, edite ou peça para a Neura criar planilhas, analisar e gerar relatórios. Em Conexões você pode receber dados do seu site automaticamente.' },
  { chaves: ['post', 'instagram', 'tiktok', 'wave', 'divulgar'],
    resposta: 'A NeuraWave cria e agenda posts para Instagram e TikTok. Conecte a conta em NeuraManager → NeuraWave.' },
  { chaves: ['teste gratis', 'teste grátis', 'gratis', 'grátis', 'testar', 'trial', 'experimentar'],
    resposta: 'Temos 7 dias grátis do plano Core, sem cartão, uma vez por conta. Antes, confirme seu e-mail pelo link que mandamos no cadastro. Depois é só ir em Conta → Planos e tocar em "Começar teste grátis". Quando acaba, a IA pausa e nada do que você criou é apagado.' },
  { chaves: ['autenticador', 'duas etapas', '2fa', 'google authenticator'],
    resposta: 'A verificação em duas etapas é opcional, mas recomendada. Ligue em Configurações → Privacidade e segurança. Você precisa de um app autenticador grátis no celular (Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis); os links estão na própria página. Guarde os códigos de recuperação que aparecem no final.' },
  { chaves: ['cancelar', 'reembolso', 'estorno'],
    resposta: 'Para cancelar ou pedir reembolso, fale com a equipe: vou abrir um chamado para você.', humano: true },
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
    return { resposta: 'Claro! Vou passar para a nossa equipe. Deixe seu e-mail que respondemos por lá.', transferir: true };
  }
  const achado = FAQ.find((f) => f.chaves.some((c) => m.includes(normalizar(c))));
  if (achado) return { resposta: achado.resposta, transferir: Boolean(achado.humano) };
  return { resposta: 'Não tenho certeza sobre isso. Toque em "Falar com a equipe" e uma pessoa responde por e-mail.', transferir: false };
}

async function contaSuporte() {
  if (!env.SUPORTE_USUARIO_ID) return null;
  return users.findById(env.SUPORTE_USUARIO_ID).catch(() => null);
}

async function abrirChamado({ conversaId, usuario, email, resumo }) {
  const { rows } = await db.query(
    `INSERT INTO support_tickets (conversa_id, user_id, email, resumo) VALUES ($1, $2, $3, $4)
     ON CONFLICT (conversa_id) DO UPDATE SET resumo = support_tickets.resumo || E'\n' || EXCLUDED.resumo,
       email = COALESCE(EXCLUDED.email, support_tickets.email), status = 'aberto'
     RETURNING id, (xmax = 0) AS novo`,
    [conversaId, usuario?.id || null, email || usuario?.email || null, resumo.slice(0, 4000)]);
  if (rows[0].novo) {
    for (const admin of env.ADMIN_EMAILS) {
      emailService.enviarChamadoSuporte(admin, { email: email || usuario?.email, resumo }).catch(() => {});
    }
  }
  return rows[0].id;
}

/** Responde uma mensagem do chat de suporte. */
exports.responder = async ({ mensagem, conversaId, usuario, email }) => {
  const conta = await contaSuporte();
  let r = null;
  if (conta) {
    try {
      const resp = await neuraflow.chamar('POST', '/v1/bot/chat', {
        user: conta, produtos: await users.productSlugs(conta.id),
        corpo: { mensagem: usuario ? `[cliente logado: ${usuario.nome}] ${mensagem}` : mensagem, conversa_id: `sup-${conversaId}` },
      });
      r = { resposta: resp.resposta, transferir: resp.transferir_para_humano, fonte: 'neurabot' };
    } catch (err) {
      console.warn('Suporte: NeuraBot indisponível, usando FAQ:', err.message);
    }
  }
  if (!r) r = { ...respostaFaq(mensagem), fonte: 'faq' };
  let chamado = null;
  if (r.transferir) {
    chamado = await abrirChamado({ conversaId, usuario, email, resumo: `Cliente: ${mensagem}\nBot: ${r.resposta}` });
  }
  return { resposta: r.resposta, transferido: Boolean(r.transferir), chamado, fonte: r.fonte };
};

exports.abrirChamado = abrirChamado;
exports.respostaFaq = respostaFaq;
