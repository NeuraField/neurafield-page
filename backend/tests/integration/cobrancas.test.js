/**
 * Dinheiro: reembolso, troca de plano, cartão recusado, avisos perdidos, Pix por período, desistência, e-mails e
 * benefícios de uma vez só. O Mercado Pago é o falso de tests/helpers/setup.js.
 */
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

let t; let env; let mp; let cobranca; let email;
const enviados = [];
before(async () => {
  t = await require('../helpers/setup').iniciar();
  env = require('../../src/config/env');
  mp = require('../../src/services/mercadopago.service');
  cobranca = require('../../src/services/cobranca.service');
  email = require('../../src/services/email.service');
  // Espião: guarda o que seria enviado e ainda monta o e-mail de verdade (um erro no texto quebra o teste)
  for (const nome of ['enviarCompraAprovada', 'enviarCobrancaRecusada', 'enviarLembreteRenovacao', 'enviarAssinaturaCancelada',
    'enviarReembolso', 'enviarAcessoAcabando', 'enviarDesistenciaRecebida', 'enviarAlertaPagamento']) {
    const original = email[nome];
    email[nome] = async (para, d) => { enviados.push({ nome, para: para.email || para, d }); return original(para, d); };
  }
});
after(async () => { await t.encerrar(); });
beforeEach(() => { enviados.length = 0; });

const DIA = 86400000;
const CARTAO = { payment_method_id: 'visa', token: 'tok-ok', installments: 1, payer: { email: 'pagador@example.com' } };
const PIX = { payment_method_id: 'pix', payer: { email: 'pagador@example.com' } };
const dias = (d) => Math.round((new Date(d) - Date.now()) / DIA);
const mails = (nome) => enviados.filter((e) => e.nome === nome);

async function conta(nome) {
  const mail = `${nome}@example.com`;
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente', email: mail, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { token: r.data.token, id: r.data.usuario.id, email: mail };
}
const plano = (slug, ciclo = 'mensal') => ({ tipo: 'plano', slug, ciclo });
const checkout = (c, item, renovacao) => t.api('POST', '/pedidos/checkout', { token: c.token, body: { itens: [item], renovacao } });
const previa = async (c, item, renovacao) => (await t.api('POST', '/pedidos/previa', { token: c.token, body: { itens: [item], renovacao } })).data;
const webhook = (id, tipo = 'payment') => t.api('POST', `/pagamentos/webhook?data.id=${id}&type=${tipo}`, { body: { type: tipo, data: { id } } });
const usuario = async (c) => (await t.db.query('SELECT plano, plano_expira_em FROM users WHERE id = $1', [c.id])).rows[0];
const assinaturas = async (c) => (await t.db.query('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at', [c.id])).rows;
const pedidos = async (c) => (await t.db.query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at', [c.id])).rows;

/** Assina e paga a 1ª cobrança. */
async function assinar(c, item) {
  const r = await checkout(c, item);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const p = await t.pagarAssinatura(c.token, r.data.pedido.id);
  assert.equal(p.data.pedido.status, 'pago', JSON.stringify(p.data));
  return (await assinaturas(c)).find((s) => s.pedido_inicial_id === r.data.pedido.id);
}
let n = 0;
/** O Mercado Pago cobra a assinatura (sem avisar; use webhook(id) para avisar). */
function cobrar(sub, valor, extra = {}) {
  const id = `auto-${n += 1}`;
  t.pagamentosFalsos.set(id, { id, status: 'approved', pedidoId: `sub:${sub.id}`, valorCentavos: valor, moeda: 'BRL', ...extra });
  return id;
}
/** Volta o relógio da conta: tudo que foi pago aconteceu `d` dias antes. */
async function passaram(c, d) {
  await t.db.query(`UPDATE orders SET pago_em = pago_em - make_interval(days => $2) WHERE user_id = $1`, [c.id, d]);
  await t.db.query(`UPDATE users SET plano_expira_em = plano_expira_em - make_interval(days => $2) WHERE id = $1`, [c.id, d]);
  await t.db.query(`UPDATE user_products SET expira_em = expira_em - make_interval(days => $2) WHERE user_id = $1`, [c.id, d]);
  await t.db.query(`UPDATE subscriptions SET conferida_em = NULL, proxima_cobranca = proxima_cobranca - make_interval(days => $2) WHERE user_id = $1`, [c.id, d]);
}
const estornar = (id) => { t.pagamentosFalsos.get(id).status = 'refunded'; return webhook(id); };

test('reembolso cancela a assinatura no Mercado Pago, tira o acesso e avisa o cliente uma vez', async () => {
  const c = await conta('reembolso');
  const sub = await assinar(c, plano('core'));
  assert.equal(mails('enviarCompraAprovada').length, 1);
  const compra = mails('enviarCompraAprovada')[0].d;
  assert.equal(compra.renova.valor, 14990);
  assert.ok(dias(compra.desistirAte) >= 7);

  const [pedido] = await pedidos(c);
  await estornar(pedido.gateway_payment_id);
  await webhook(pedido.gateway_payment_id);   // o Mercado Pago repete o aviso
  assert.equal((await usuario(c)).plano, 'gratuito');
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).status, 'cancelada');
  const [depois] = await assinaturas(c);
  assert.equal(depois.status, 'cancelada');
  assert.ok(depois.gateway_cancelada_em);
  assert.equal(mails('enviarReembolso').length, 1);
  assert.equal(mails('enviarAssinaturaCancelada').length, 0, 'o e-mail do reembolso já conta que cancelou');
});

test('se o Mercado Pago não cancelar na hora, a equipe é avisada e a conferência tenta de novo', async () => {
  const c = await conta('cancela-depois');
  const sub = await assinar(c, plano('core'));
  const cancelar = mp.cancelarAssinatura;
  mp.cancelarAssinatura = async () => { throw new Error('timeout'); };
  const [pedido] = await pedidos(c);
  assert.equal((await estornar(pedido.gateway_payment_id)).status, 200, 'o reembolso não se perde por causa disso');
  assert.equal((await usuario(c)).plano, 'gratuito');
  assert.equal((await assinaturas(c))[0].gateway_cancelada_em, null);
  assert.equal(mails('enviarAlertaPagamento').length, 1);

  mp.cancelarAssinatura = cancelar;
  // O aviso do Mercado Pago dizendo "autorizada" não reativa o que cancelamos
  await webhook(sub.gateway_preapproval_id, 'subscription_preapproval');
  assert.equal((await assinaturas(c))[0].status, 'cancelada');
  await cobranca.rodar();
  assert.ok((await assinaturas(c))[0].gateway_cancelada_em);
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).status, 'cancelada');
});

test('trocar de plano: a antiga é cancelada, os dias viram dias do novo e a renovação antiga não rebaixa', async () => {
  const c = await conta('troca');
  const essencial = await assinar(c, plano('essencial', 'anual'));
  await passaram(c, 65);   // faltam 300 dias
  const p = await previa(c, plano('core'));
  assert.equal(p.bloqueio, null);
  assert.ok(p.avisos.some((a) => /(299|300) dias que faltam do Essencial viram 139 dias do Core/.test(a)), p.avisos.join(' | '));
  assert.ok(p.avisos.some((a) => /Plano Essencial \(anual\)\) é cancelada/.test(a)));

  await assinar(c, plano('core'));
  let u = await usuario(c);
  assert.equal(u.plano, 'core');
  assert.ok(dias(u.plano_expira_em) >= 139 + 28 && dias(u.plano_expira_em) <= 140 + 31, `${dias(u.plano_expira_em)} dias`);
  const [antiga, nova] = await assinaturas(c);
  assert.equal(antiga.status, 'cancelada');
  assert.equal(t.assinaturasFalsas.get(antiga.gateway_preapproval_id).status, 'cancelada');
  assert.equal(nova.status, 'ativa');

  // Uma cobrança da antiga que já estava a caminho: não rebaixa, vira tempo de Core, e a equipe é avisada
  const antes = u.plano_expira_em;
  enviados.length = 0;
  await webhook(cobrar(essencial, 69620));
  u = await usuario(c);
  assert.equal(u.plano, 'core');
  assert.ok(new Date(u.plano_expira_em) - new Date(antes) > 160 * DIA);
  assert.equal(mails('enviarAlertaPagamento').length, 1);
  assert.equal(mails('enviarCompraAprovada').length, 0);

  // Devolver o Core traz de volta o Essencial que estava pago
  const doCore = (await pedidos(c)).find((o) => o.subscription_id === nova.id);
  await estornar(doCore.gateway_payment_id);
  assert.equal((await usuario(c)).plano, 'essencial');
});

test('assinar o plano aposenta o produto avulso que ele já inclui; e com o plano o avulso não é vendido', async () => {
  const c = await conta('incluido');
  const avulso = await assinar(c, { tipo: 'produto', slug: 'neurasheet' });
  await assinar(c, plano('essencial'));
  assert.equal((await assinaturas(c)).find((s) => s.id === avulso.id).status, 'cancelada');
  const r = await checkout(c, { tipo: 'produto', slug: 'neurasheet' });
  assert.equal(r.status, 409);
  assert.match(r.data.erro, /já inclui NeuraSheet/);
});

test('"renovar" um plano que já renova sozinho não cria outra assinatura; depois de cancelar, soma o período', async () => {
  const c = await conta('renovar');
  const sub = await assinar(c, plano('core'));
  let r = await checkout(c, plano('core'));
  assert.equal(r.status, 409);
  assert.match(r.data.erro, /já renova sozinha/);
  assert.equal((await assinaturas(c)).length, 1);

  assert.equal((await t.api('POST', `/pedidos/assinaturas/${sub.id}/cancelar`, { token: c.token })).status, 200);
  assert.equal(mails('enviarAssinaturaCancelada').length, 1);
  assert.ok(dias(mails('enviarAssinaturaCancelada')[0].d.ate) > 27);
  await webhook(sub.gateway_preapproval_id, 'subscription_preapproval');
  assert.equal(mails('enviarAssinaturaCancelada').length, 1, 'o aviso do Mercado Pago não repete o e-mail');

  await assinar(c, plano('core'));
  assert.ok(dias((await usuario(c)).plano_expira_em) > 55);
});

test('desconto que não saiu a tempo: a renovação mais barata vale, e a conferência corrige o valor', async () => {
  env.DESCONTO_PRIMEIRA_COMPRA = 20;
  const c = await conta('desconto-preso');
  const trocarValor = mp.atualizarValorAssinatura;
  mp.atualizarValorAssinatura = async () => { throw new Error('timeout'); };
  const sub = await assinar(c, plano('core'));
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).valor, 11992);
  await webhook(cobrar(sub, 11992));
  const [, renovacao] = await pedidos(c);
  assert.equal(renovacao.status, 'pago');
  assert.equal(renovacao.total_centavos, 11992);
  assert.ok(dias((await usuario(c)).plano_expira_em) > 55);

  mp.atualizarValorAssinatura = trocarValor;
  await cobranca.rodar();
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).valor, 14990);
  env.DESCONTO_PRIMEIRA_COMPRA = 0;
});

test('aviso perdido: a conferência acha as cobranças, da mais antiga para a mais nova, e uma falha não para as outras', async () => {
  env.DESCONTO_PRIMEIRA_COMPRA = 20;
  const quebrada = await conta('quebrada');
  const p1 = await checkout(quebrada, plano('core'));
  await t.api('POST', `/pedidos/${p1.data.pedido.id}/pagar`, { token: quebrada.token, body: CARTAO });
  t.assinaturasFalsas.delete((await assinaturas(quebrada))[0].gateway_preapproval_id);

  const c = await conta('perdido');
  const p2 = await checkout(c, plano('core'));
  await t.api('POST', `/pedidos/${p2.data.pedido.id}/pagar`, { token: c.token, body: CARTAO });
  const [sub] = await assinaturas(c);
  cobrar(sub, 11992);
  cobrar(sub, 14990);
  assert.equal((await usuario(c)).plano, 'gratuito');

  await cobranca.rodar();
  await cobranca.rodar();
  const lista = await pedidos(c);
  assert.deepEqual(lista.map((o) => [o.status, o.total_centavos]), [['pago', 11992], ['pago', 14990]]);
  assert.ok(dias((await usuario(c)).plano_expira_em) > 55);
  assert.equal(mails('enviarCompraAprovada').length, 1);
  env.DESCONTO_PRIMEIRA_COMPRA = 0;
});

test('aviso perdido: a tela do checkout pergunta ao Mercado Pago e libera', async () => {
  const c = await conta('tela');
  const p = await checkout(c, plano('essencial'));
  const r = await t.api('POST', `/pedidos/${p.data.pedido.id}/pagar`, { token: c.token, body: CARTAO });
  assert.equal(r.data.pedido.cobrando, true);
  cobrar((await assinaturas(c))[0], 6990);
  assert.equal((await t.api('GET', `/pedidos/${p.data.pedido.id}`, { token: c.token })).data.pedido.status, 'pago');
});

test('renovação atrasada: 5 dias de folga; o pagamento conta do fim certo; sem pagamento, acaba', async () => {
  const c = await conta('folga');
  const sub = await assinar(c, plano('core'));
  const pagoAte = async () => (await require('../../src/services/acesso.service').calcular(c.id)).plano.fim;
  await passaram(c, dias((await usuario(c)).plano_expira_em));   // vence agora
  await cobranca.rodar();
  // A folga conta do fim pago (que pode cair um ou dois dias antes: os meses têm tamanhos diferentes)
  const pago = await pagoAte();
  assert.ok(dias(pago) <= 0, 'a data paga não muda');
  assert.equal(new Date((await usuario(c)).plano_expira_em) - new Date(pago), 5 * DIA);

  // Recusada: um e-mail só, mesmo que o Mercado Pago tente de novo
  await webhook(cobrar(sub, 14990, { status: 'rejected', statusDetalhe: 'cc_rejected_insufficient_amount' }));
  await webhook(cobrar(sub, 14990, { status: 'rejected', statusDetalhe: 'cc_rejected_insufficient_amount' }));
  assert.equal(mails('enviarCobrancaRecusada').length, 1);
  assert.equal(mails('enviarCobrancaRecusada')[0].d.primeira, false);
  assert.equal((await t.api('GET', '/pedidos/assinaturas', { token: c.token })).data.assinaturas[0].atrasada, true);
  assert.equal((await previa(c, plano('core'))).bloqueio, null, 'atrasada, pode assinar de novo com outro cartão');

  await webhook(cobrar(sub, 14990));
  assert.ok(dias((await usuario(c)).plano_expira_em) <= 31, 'a folga não vira tempo de graça');

  await passaram(c, 45);
  await cobranca.rodar();
  assert.ok((await usuario(c)).plano_expira_em < new Date());
});

test('1ª cobrança recusada: o pedido diz a verdade e aceita outro cartão, sem deixar dois cobrando', async () => {
  const c = await conta('recusada');
  const p = await checkout(c, plano('core'));
  const id = p.data.pedido.id;
  await t.api('POST', `/pedidos/${id}/pagar`, { token: c.token, body: CARTAO });
  // Enquanto a cobrança está andando, outro cartão espera
  assert.equal((await t.api('POST', `/pedidos/${id}/pagar`, { token: c.token, body: CARTAO })).status, 409);
  assert.equal((await t.api('GET', '/pedidos/assinaturas', { token: c.token })).data.assinaturas[0].status, 'pendente');

  const [sub] = await assinaturas(c);
  const recusado = cobrar(sub, 14990, { status: 'rejected', statusDetalhe: 'cc_rejected_insufficient_amount' });
  await webhook(recusado);
  const { data } = await t.api('GET', `/pedidos/${id}`, { token: c.token });
  assert.equal(data.pedido.status, 'recusado');
  assert.equal(data.pedido.recusa, 'cc_rejected_insufficient_amount');
  assert.equal((await t.api('GET', '/pedidos/assinaturas', { token: c.token })).data.assinaturas[0].recusada, true);
  assert.equal(mails('enviarCobrancaRecusada').length, 1);

  const cancelados = [];
  const cancelar = mp.cancelarAssinatura;
  mp.cancelarAssinatura = async (x) => { cancelados.push(x); return cancelar(x); };
  const r = await t.api('POST', `/pedidos/${id}/pagar`, { token: c.token, body: { ...CARTAO, token: 'tok-outro' } });
  mp.cancelarAssinatura = cancelar;
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(cancelados, [sub.gateway_preapproval_id]);
  assert.equal(r.data.pedido.status, 'pendente');
  await webhook(recusado);
  assert.equal((await pedidos(c))[0].status, 'pendente', 'a recusa antiga, repetida, não vale para o cartão novo');
  await webhook(cobrar(sub, 14990));
  assert.equal((await usuario(c)).plano, 'core');
});

test('Pix por período: libera sem renovar, soma, encerra a assinatura do cartão e avisa antes de acabar', async () => {
  const c = await conta('pix-periodo');
  await assinar(c, plano('core'));
  const p = await previa(c, plano('core', 'anual'), 'avulsa');
  assert.ok(p.avisos.some((a) => /soma mais 1 ano/.test(a)) && p.avisos.some((a) => /é cancelada/.test(a)), p.avisos.join(' | '));

  const r = await checkout(c, plano('core', 'anual'), 'avulsa');
  assert.equal(r.data.pedido.recorrente, false);
  assert.equal(r.data.pedido.itens[0].descricao, 'Plano Core, 1 ano');
  const pago = await t.api('POST', `/pedidos/${r.data.pedido.id}/pagar`, { token: c.token, body: PIX });
  assert.ok(pago.data.pagamento.pix.qrCode);
  assert.equal((await assinaturas(c))[0].status, 'ativa', 'só muda quando o Pix for pago');
  enviados.length = 0;
  t.pagamentosFalsos.get(pago.data.pagamento.id).status = 'approved';   // aviso perdido
  await cobranca.rodar();
  assert.ok(dias((await usuario(c)).plano_expira_em) > 385);
  assert.equal((await assinaturas(c)).length, 1);
  assert.equal((await assinaturas(c))[0].status, 'cancelada');
  const [aviso] = mails('enviarCompraAprovada');
  assert.equal(aviso.d.renova, null);
  assert.ok(dias(aviso.d.ate) > 385);

  await passaram(c, dias((await usuario(c)).plano_expira_em) - 4);
  await cobranca.rodar();
  await cobranca.rodar();
  assert.equal(mails('enviarAcessoAcabando').length, 1);
  assert.match(mails('enviarAcessoAcabando')[0].d.link, /plano=core&ciclo=anual&renovacao=avulsa/);
  assert.equal(dias((await usuario(c)).plano_expira_em), 4, 'sem renovação automática não há folga');
});

test('dois pagamentos no mesmo pedido: a equipe é avisada e estornar o segundo não tira o acesso', async () => {
  const c = await conta('em-dobro');
  const r = await checkout(c, plano('core'), 'avulsa');
  const id = r.data.pedido.id;
  const pix = (await t.api('POST', `/pedidos/${id}/pagar`, { token: c.token, body: PIX })).data.pagamento.id;
  assert.equal((await t.api('POST', `/pedidos/${id}/pagar`, { token: c.token, body: CARTAO })).data.pedido.status, 'pago');
  t.pagamentosFalsos.get(pix).status = 'approved';
  await webhook(pix); await webhook(pix);
  assert.equal(mails('enviarAlertaPagamento').length, 1);
  await estornar(pix);
  assert.equal((await usuario(c)).plano, 'core');
  assert.equal(mails('enviarReembolso').length, 0);
});

test('reembolso tira só o que aquele pagamento deu', async () => {
  const c = await conta('exato');
  const ids = [];
  for (let i = 0; i < 3; i += 1) {
    const r = await checkout(c, { tipo: 'produto', slug: 'neurasheet' }, 'avulsa');
    ids.push((await t.api('POST', `/pedidos/${r.data.pedido.id}/pagar`, { token: c.token, body: CARTAO })).data.pagamento.id);
  }
  const fim = async () => (await t.db.query('SELECT status, expira_em FROM user_products WHERE user_id = $1', [c.id])).rows[0];
  assert.ok(dias((await fim()).expira_em) > 85);
  await estornar(ids[0]); await estornar(ids[2]);
  assert.ok(dias((await fim()).expira_em) <= 31, 'sobra o mês que continua pago');
  assert.equal((await fim()).status, 'ativo');
  await estornar(ids[1]);
  assert.equal((await fim()).status, 'cancelado');
});

test('desistir nos 7 dias: para as cobranças, abre um chamado e confirma por e-mail; depois do prazo, não', async () => {
  const c = await conta('desiste');
  const sub = await assinar(c, plano('core'));
  const [pedido] = await pedidos(c);
  const lista = async () => (await t.api('GET', '/pedidos', { token: c.token })).data.pedidos[0];
  assert.ok((await lista()).desistirAte);
  const outro = await conta('intrometido');
  assert.equal((await t.api('POST', `/pedidos/${pedido.id}/desistir`, { token: outro.token, body: {} })).status, 404);

  const r = await t.api('POST', `/pedidos/${pedido.id}/desistir`, { token: c.token, body: { motivo: 'Não era para mim' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.pedido.desistencia, true);
  assert.equal(r.data.pedido.desistirAte, null);
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).status, 'cancelada');
  assert.equal((await usuario(c)).plano, 'core', 'o acesso só sai quando o dinheiro voltar');
  const { rows: [chamado] } = await t.db.query('SELECT resumo, email FROM support_tickets WHERE conversa_id = $1', [`desistencia-${pedido.id}`]);
  assert.match(chamado.resumo, /REEMBOLSO.*R\$/);
  assert.match(chamado.resumo, /Não era para mim/);
  assert.equal(mails('enviarDesistenciaRecebida').length, 1);
  assert.equal((await t.api('POST', `/pedidos/${pedido.id}/desistir`, { token: c.token, body: {} })).status, 409);

  const tarde = await conta('tarde');
  await assinar(tarde, plano('core'));
  await passaram(tarde, 9);
  assert.equal((await t.api('POST', `/pedidos/${(await pedidos(tarde))[0].id}/desistir`, { token: tarde.token, body: {} })).status, 409);
});

test('renovação anual chegando: um lembrete com o valor e a data', async () => {
  const c = await conta('anual');
  await assinar(c, plano('core', 'anual'));
  await passaram(c, 357);
  await cobranca.rodar(); await cobranca.rodar();
  assert.equal(mails('enviarLembreteRenovacao').length, 1);
  assert.equal(mails('enviarLembreteRenovacao')[0].d.valor, 149300);
});

test('e-mail que não sai não derruba o pagamento e pode ser tentado de novo', async () => {
  const original = email.enviarCompraAprovada;
  email.enviarCompraAprovada = async () => { throw new Error('Resend fora do ar'); };
  const c = await conta('sem-email');
  await assinar(c, plano('essencial'));
  assert.equal((await usuario(c)).plano, 'essencial');
  const { rows } = await t.db.query('SELECT 1 FROM avisos_enviados WHERE chave = $1', [`compra:${(await pedidos(c))[0].id}`]);
  assert.equal(rows.length, 0, 'a chave só fica quando o e-mail sai');
  email.enviarCompraAprovada = original;
});

test('teste grátis e desconto não voltam ao excluir a conta e criar outra com o mesmo e-mail', async () => {
  env.DESCONTO_PRIMEIRA_COMPRA = 20;
  const excluir = (c) => t.api('DELETE', '/usuarios/conta', { token: c.token, body: { senha: 'senhaForte123', confirmacao: 'EXCLUIR' } });
  const testar = async (c) => { await t.confirmarEmail(c.email); return t.api('POST', '/usuarios/teste-gratis', { token: c.token }); };
  let c = await conta('de.novo');
  assert.equal((await testar(c)).status, 201);
  assert.equal((await excluir(c)).status, 200);
  c = await conta('de.novo');
  assert.equal((await testar(c)).status, 409);
  assert.equal((await t.api('GET', '/pedidos/desconto', { token: c.token })).data.percentual, 20, 'quem só testou ainda tem a primeira compra');
  await assinar(c, plano('essencial'));
  assert.equal((await excluir(c)).status, 200);
  c = await conta('de.novo+outra');
  assert.equal((await t.api('GET', '/pedidos/desconto', { token: c.token })).data.percentual, 0);

  const { rows } = await t.db.query('SELECT * FROM beneficios_usados');
  assert.ok(!JSON.stringify(rows).includes('novo'), 'só o hash fica');
  env.DESCONTO_PRIMEIRA_COMPRA = 0;
});
