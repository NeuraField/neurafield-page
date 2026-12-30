/**
 * Envio de e-mails transacionais pelo Resend (https://resend.com).
 * Com RESEND_API_KEY definido os e-mails saem de verdade; sem ela, só aparecem no log da API
 * (em desenvolvimento, com o link de recuperação de senha, para testar).
 */
const env = require('../config/env');

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * O nome é texto livre e sai num e-mail com a marca da NF, para um endereço que ainda não foi confirmado. Só entra se
 * parecer um nome: "Ganhou_R$500_em_site.com" viraria golpe com a nossa assinatura.
 */
function comNome(frase, nome) {
  const primeiro = String(nome || '').trim().split(/\s+/)[0];
  return /^\p{L}[\p{L}'’-]{1,19}$/u.test(primeiro) ? `${frase}, ${primeiro}` : frase;
}

exports.comNome = comNome;

/** Modelo simples e sóbrio, legível em qualquer cliente de e-mail. */
function modelo({ titulo, paragrafos, botao }) {
  const ps = paragrafos.map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#2a313c">${p}</p>`).join('');
  const btn = botao
    ? `<p style="margin:24px 0"><a href="${escapar(botao.link)}" style="display:inline-block;padding:12px 20px;border-radius:6px;background:#0369a1;color:#ffffff;font-weight:600;text-decoration:none">${escapar(botao.texto)}</a></p>`
    : '';
  return `<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;padding:32px 16px;background:#f6f7f9;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e6eb;border-radius:10px">
<tr><td style="padding:28px 32px">
<p style="margin:0 0 24px;font-weight:700;letter-spacing:2px;font-size:13px;color:#0d1117">NEURAFIELD</p>
<h1 style="margin:0 0 16px;font-size:20px;color:#0d1117">${escapar(titulo)}</h1>
${ps}${btn}
<p style="margin:24px 0 0;font-size:12px;color:#5f6878">Você recebeu este e-mail porque tem uma conta na NeuraField.</p>
</td></tr></table></body></html>`;
}

/** Devolve true se o e-mail saiu (ou se só vai para o log) e false se falhou. Nunca lança erro. */
async function enviar({ para, assunto, html, logExtra = '' }) {
  if (env.NODE_ENV === 'test') return true;
  if (!env.RESEND_API_KEY) {
    console.log(`📧 [email] ${assunto} → ${para}${logExtra && !env.isProd ? `\n   ${logExtra}` : ''}`);
    return true;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [para], subject: assunto, html }),
    });
    if (!res.ok) console.error(`📧 [email] Resend recusou "${assunto}" (${res.status}): ${await res.text()}`);
    return res.ok;
  } catch (err) {
    // Falha no envio nunca derruba o cadastro nem a recuperação de senha
    console.error(`📧 [email] Falha ao enviar "${assunto}": ${err.message}`);
    return false;
  }
}

exports.enviarBoasVindas = (user) => enviar({
  para: user.email,
  assunto: 'Bem-vindo à NeuraField',
  html: modelo({
    titulo: `${comNome('Olá', user.nome)}!`,
    paragrafos: ['Sua conta na NeuraField foi criada com sucesso.',
      'Explore o NeuraPlace, conheça os planos e, após a primeira compra, gerencie tudo pelo NeuraManager.'],
    botao: { texto: 'Acessar a plataforma', link: env.FRONTEND_URL },
  }),
});

/** Link de confirmação do e-mail. No cadastro já serve de boas-vindas (um e-mail só, em vez de dois). */
exports.enviarConfirmacaoEmail = (user, link, { boasVindas = false } = {}) => enviar({
  para: user.email,
  assunto: boasVindas ? 'Bem-vindo à NeuraField: confirme seu e-mail' : 'Confirme seu e-mail — NeuraField',
  logExtra: link,
  html: modelo({
    titulo: boasVindas ? `${comNome('Olá', user.nome)}! Falta só confirmar seu e-mail` : 'Confirme seu e-mail',
    paragrafos: [
      boasVindas ? 'Sua conta na NeuraField foi criada. Clique no botão para confirmar que este e-mail é seu.'
        : 'Clique no botão para confirmar que este é o e-mail da sua conta na NeuraField.',
      'Com o e-mail confirmado você pode começar o teste grátis do Core e recebe os avisos da sua conta. O link vale por 24 horas.',
      'Se não foi você que criou a conta, ignore este e-mail.'],
    botao: { texto: 'Confirmar meu e-mail', link },
  }),
});

exports.enviarRecuperacaoSenha =(user, link) => enviar({
  para: user.email,
  assunto: 'Redefinição de senha — NeuraField',
  logExtra: link,
  html: modelo({
    titulo: 'Redefinir sua senha',
    paragrafos: ['Recebemos um pedido para redefinir a senha da sua conta. O link vale por 1 hora.',
      'Se não foi você, ignore este e-mail: sua senha continua a mesma.'],
    botao: { texto: 'Criar nova senha', link },
  }),
});

const TIPO_CHAMADO = {
  ajuda: ['Suporte: novo chamado', 'O bot de suporte passou um atendimento para a equipe'],
  sugestao: ['Sugestão para a NF', 'Alguém mandou uma sugestão'],
  erro: ['Erro reportado no site', 'Alguém reportou um erro'],
};

/** Chamado de suporte, sugestão ou erro reportado no botão Ajuda (vai para ADMIN_EMAILS). */
exports.enviarChamadoSuporte = (para, chamado) => enviar({
  para,
  assunto: `${(TIPO_CHAMADO[chamado.tipo] || TIPO_CHAMADO.ajuda)[0]} (${chamado.email || 'visitante'})`,
  html: modelo({
    titulo: (TIPO_CHAMADO[chamado.tipo] || TIPO_CHAMADO.ajuda)[1],
    paragrafos: [`De: ${escapar(chamado.email || 'visitante sem e-mail')}`, escapar(chamado.resumo),
      'Responda pelo painel da NF (Suporte) ou direto por e-mail.'],
    botao: { texto: 'Abrir o painel da NF', link: `${env.FRONTEND_URL}/nf-painel` },
  }),
});

/** Pedido de parceria novo (vai para ADMIN_EMAILS). */
exports.enviarNovaParceria = (para, p, porte) => enviar({
  para,
  assunto: `Parceria: ${p.empresa} quer ser parceira da NF`,
  html: modelo({
    titulo: `Novo pedido de parceria: ${p.empresa}`,
    paragrafos: [`${escapar(p.nome)} · ${escapar(porte)} · ${escapar(p.email)} · ${escapar(p.telefone)}`,
      `<b>Oferece:</b> ${escapar(p.oferece)}`, `<b>Quer em troca:</b> ${escapar(p.recebe)}`,
      'Veja o pedido completo e mude o status na aba Parceiros do painel da NF.'],
    botao: { texto: 'Abrir o painel da NF', link: `${env.FRONTEND_URL}/nf-painel` },
  }),
});

/** Confirmação de que a conta foi excluída (vai para o e-mail antigo, antes de ele ser apagado). */
exports.enviarContaExcluida = ({ email, nome }) => enviar({
  para: email,
  assunto: 'Sua conta na NeuraField foi excluída',
  html: modelo({
    titulo: comNome('Até logo', nome),
    paragrafos: ['Sua conta na NeuraField foi excluída, junto com o que você criou nos produtos (conversas, publicações, planilhas e memórias da IA).',
      'Assinaturas foram canceladas e não haverá novas cobranças. Os registros dos pagamentos já feitos ficam guardados sem o seu nome e e-mail, porque a lei fiscal exige.',
      'Se não foi você que pediu, responda este e-mail.'],
  }),
});

const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

exports.enviarTesteComecou = (user, dias) => enviar({
  para: user.email,
  assunto: `Seu teste grátis do Core começou (${dias} dias)`,
  html: modelo({
    titulo: `${comNome('Bom teste', user.nome)}!`,
    paragrafos: [`Até ${dataBR(user.plano_expira_em)} você tem o plano Core: NeuraBot, NeuraSheet e NeuraWave, com a memória integrada entre as IAs.`,
      'Durante o teste a cota de IA é menor que a do Core pago. Tudo que você criar continua guardado depois do teste.'],
    botao: { texto: 'Abrir o NeuraManager', link: `${env.FRONTEND_URL}/neuramanager` },
  }),
});

exports.enviarTesteAcabando = (user) => enviar({
  para: user.email,
  assunto: 'Seu teste grátis do Core acaba em breve',
  html: modelo({
    titulo: 'Faltam poucos dias de teste',
    paragrafos: [`Seu teste do Core vai até ${dataBR(user.plano_expira_em)}. Depois disso a IA dos produtos pausa, mas nada é apagado.`,
      'Assinando agora, a primeira compra tem desconto, e o plano anual sai 17% mais barato.'],
    botao: { texto: 'Ver os planos', link: `${env.FRONTEND_URL}/planos` },
  }),
});

/** O banco não responde há um tempo: a /health da API não acusa isso, então o aviso vai para ADMIN_EMAILS. */
exports.enviarBancoFora = (para, { minutos, motivo }) => enviar({
  para,
  assunto: 'Atenção: o banco de dados da NeuraField está fora do ar',
  html: modelo({
    titulo: 'O banco de dados não responde',
    paragrafos: [`Faz ${minutos} minutos que a API não consegue falar com o banco. Login, compras e produtos estão parados.`,
      `Motivo técnico: ${escapar(motivo)}`,
      'Abra o painel do Neon e veja se as horas grátis do mês acabaram (Usage). O passo a passo está em docs/deploy-render.md.'],
  }),
});

/** Aviso de um produto (alguém pediu uma pessoa, post falhou, IA do mês acabando). */
exports.enviarAvisoProduto = (user, { titulo, texto, link }) => enviar({
  para: user.email,
  assunto: titulo,
  html: modelo({
    titulo,
    paragrafos: [escapar(texto), 'Para parar de receber estes e-mails, abra o produto no NeuraManager e desligue em Personalizar → Avisos.'],
    botao: { texto: 'Abrir no site', link: `${env.FRONTEND_URL}${link || '/neuramanager'}` },
  }),
});

/** Algo mudou na segurança da conta. Vai sempre, para a pessoa descobrir se não foi ela. */
exports.enviarAvisoSeguranca = (para, { titulo, texto }) => enviar({
  para,
  assunto: `${titulo} — NeuraField`,
  html: modelo({
    titulo,
    paragrafos: [escapar(texto), 'Foi você? Então está tudo certo. Se não foi, crie uma senha nova agora mesmo.'],
    botao: { texto: 'Criar senha nova', link: `${env.FRONTEND_URL}/recuperar-senha` },
  }),
});

// ─── Pagamentos (chamados por avisosPagamento.service, que garante um e-mail por fato) ───

const reais = (centavos) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const PEDIDOS = `${env.FRONTEND_URL}/conta/pedidos`;

/** Comprovante da contratação. `renova` = { valor, data } na assinatura; `ate` = fim do acesso na compra por período. */
exports.enviarCompraAprovada = (user, { itens, total, renova, ate, desistirAte, trocadas = [] }) => enviar({
  para: user.email,
  assunto: 'Pagamento aprovado: seu acesso está liberado',
  html: modelo({
    titulo: 'Pagamento aprovado',
    paragrafos: [
      `Recebemos seu pagamento de <b>${reais(total)}</b>: ${escapar(itens.join(', '))}. Seu acesso já está liberado.`,
      ...(renova ? [`A assinatura renova sozinha no mesmo cartão. A próxima cobrança é de <b>${reais(renova.valor)}</b>, por volta de ${dataBR(renova.data)}. Para parar, abra Pedidos e pagamentos e toque em "Cancelar assinatura": você continua usando até o fim do período pago.`] : []),
      ...(!renova && ate ? [`Este pagamento <b>não renova sozinho</b>. Seu acesso vai até ${dataBR(ate)}, e avisamos você alguns dias antes.`] : []),
      ...trocadas.map((d) => `Sua assinatura antiga (${escapar(d)}) foi cancelada e não será mais cobrada.`),
      `Mudou de ideia? Você pode desistir até ${dataBR(desistirAte)} e receber todo o valor de volta. É só pedir em Pedidos e pagamentos.`,
      `Guarde este e-mail: ele confirma a sua contratação. As regras estão nos <a href="${env.FRONTEND_URL}/termos">Termos de Uso</a>.`],
    botao: { texto: 'Ver meus pedidos', link: PEDIDOS },
  }),
});

exports.enviarCobrancaRecusada = (user, { descricao, valor, motivo, primeira, link }) => enviar({
  para: user.email,
  assunto: 'Seu cartão foi recusado',
  html: modelo({
    titulo: 'Não conseguimos cobrar seu cartão',
    paragrafos: [
      `A cobrança de ${reais(valor)} (${escapar(descricao)}) foi recusada. ${escapar(motivo)}`,
      primeira ? 'Nada foi cobrado e o acesso ainda não foi liberado. Você pode tentar com outro cartão.'
        : 'O Mercado Pago costuma tentar de novo nos próximos dias. Para não ficar sem acesso, você pode assinar de novo com outro cartão ou pagar com Pix: a assinatura antiga é cancelada sozinha e você não paga as duas.'],
    botao: { texto: primeira ? 'Usar outro cartão' : 'Pagar de outro jeito', link },
  }),
});

exports.enviarLembreteRenovacao = (user, { descricao, valor, data }) => enviar({
  para: user.email,
  assunto: `Sua assinatura anual renova em ${dataBR(data)}`,
  html: modelo({
    titulo: 'Sua assinatura anual está perto de renovar',
    paragrafos: [`${escapar(descricao)}: por volta de ${dataBR(data)} vamos cobrar <b>${reais(valor)}</b> no seu cartão, por mais um ano.`,
      'Quer continuar? Não precisa fazer nada. Não quer? Cancele antes dessa data em Pedidos e pagamentos: você continua usando até o fim do período pago.'],
    botao: { texto: 'Ver minha assinatura', link: PEDIDOS },
  }),
});

exports.enviarAssinaturaCancelada = (user, { descricao, ate }) => enviar({
  para: user.email,
  assunto: 'Assinatura cancelada',
  html: modelo({
    titulo: 'Sua assinatura foi cancelada',
    paragrafos: [`${escapar(descricao)}: não haverá novas cobranças.`,
      ...(ate ? [`Você continua com acesso até ${dataBR(ate)}. Depois disso a IA dos produtos pausa, mas nada do que você criou é apagado.`] : []),
      'Quando quiser voltar, é só assinar de novo na página de Planos.'],
    botao: { texto: 'Ver os planos', link: `${env.FRONTEND_URL}/planos` },
  }),
});

exports.enviarReembolso = (user, { descricao, valor, assinatura }) => enviar({
  para: user.email,
  assunto: 'Seu pagamento foi devolvido',
  html: modelo({
    titulo: 'Reembolso feito',
    paragrafos: [`Devolvemos ${reais(valor)} (${escapar(descricao)}) pelo mesmo meio que você usou para pagar. No Pix costuma cair no mesmo dia; no cartão, pode aparecer só na próxima fatura.`,
      `O acesso que este pagamento dava foi encerrado${assinatura ? ' e a assinatura foi cancelada: não haverá novas cobranças' : ''}. Nada do que você criou foi apagado.`],
    botao: { texto: 'Ver meus pedidos', link: PEDIDOS },
  }),
});

/** Quem pagou só um período (Pix, por exemplo): não renova sozinho, então avisamos antes de acabar. */
exports.enviarAcessoAcabando = (user, { descricao, ate, link }) => enviar({
  para: user.email,
  assunto: `Seu acesso vai até ${dataBR(ate)}`,
  html: modelo({
    titulo: 'Seu acesso está perto de acabar',
    paragrafos: [`${escapar(descricao)}: vale até ${dataBR(ate)} e não renova sozinho.`,
      'Para continuar, pague mais um período. Os dias que ainda faltam não se perdem: o novo período é somado a eles.'],
    botao: { texto: 'Pagar mais um período', link },
  }),
});

/** Confirmação imediata de que recebemos a desistência (o reembolso é feito por uma pessoa da equipe). */
exports.enviarDesistenciaRecebida = (user, { pedido, descricao, valor }) => enviar({
  para: user.email,
  assunto: 'Recebemos seu pedido de reembolso',
  html: modelo({
    titulo: 'Recebemos sua desistência',
    paragrafos: [`Pedido #${escapar(pedido)}: ${escapar(descricao)}, ${reais(valor)}.`,
      'As próximas cobranças já foram canceladas. Nossa equipe vai devolver o valor pelo mesmo meio que você usou para pagar, e você recebe outro e-mail quando isso acontecer.'],
    botao: { texto: 'Ver meus pedidos', link: PEDIDOS },
  }),
});

/** Algo com dinheiro que precisa de uma pessoa (vai para ADMIN_EMAILS). */
exports.enviarAlertaPagamento = (para, { titulo, texto }) => enviar({
  para,
  assunto: `Pagamentos: ${titulo}`,
  html: modelo({ titulo, paragrafos: [escapar(texto)] }),
});
