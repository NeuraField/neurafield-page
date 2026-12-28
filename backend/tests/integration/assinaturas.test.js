/**
 * Assinaturas (cobrança automática no cartão) e desconto de primeira compra.
 * O Mercado Pago é o falso de tests/helpers/setup.js.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
let env;
before(async () => {
  t = await require('../helpers/setup').iniciar();
  env = require('../../src/config/env');
  env.DESCONTO_PRIMEIRA_COMPRA = 20;
});
after(async () => { await t.encerrar(); });

async function conta(email) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.token;
}
const checkout = (token, itens) => t.api('POST', '/pedidos/checkout', { token, body: { itens } });
const dias = (iso) => (new Date(iso) - Date.now()) / 86400000;
async function expiraNeurasheet(token) {
  const r = await t.api('GET', '/manager/resumo', { token });
  return r.data.produtos.find((p) => p.slug === 'neurasheet')?.expiraEm;
}
async function webhook(tipo, id) {
  return t.api('POST', `/pagamentos/webhook?data.id=${id}&type=${tipo}`, { body: { type: tipo, data: { id } } });
}

let token;
let pedido;
let preapproval;

test('primeira compra tem desconto, mostrado no pedido', async () => {
  token = await conta('assinante@example.com');
  assert.equal((await t.api('GET', '/pedidos/desconto', { token })).data.percentual, 20);
  assert.equal((await t.api('GET', '/pagamentos/config')).data.descontoPrimeiraCompra, 20);

  const r = await checkout(token, [{ tipo: 'produto', slug: 'neurasheet' }]);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  pedido = r.data.pedido;
  assert.equal(pedido.subtotal, 1990);
  assert.equal(pedido.desconto, 398);
  assert.equal(pedido.total, 1592);
  assert.equal(pedido.recorrente, true);
  // Sem chave pública, o cliente autoriza a assinatura na página do Mercado Pago
  assert.match(r.data.checkoutUrl, /subscriptions/);
});

test('os pacotes que não entregavam nada saíram de venda', async () => {
  assert.deepEqual((await t.api('GET', '/produtos?avulsos=true')).data.produtos, []);
  assert.equal((await checkout(token, [{ tipo: 'produto', slug: 'pacote-suporte' }])).status, 404);
});

test('assinatura e compra única não vão no mesmo pedido; mensal e anual também não', async () => {
  await t.db.query(`INSERT INTO products (slug, nome, categoria, preco_centavos, recorrencia) VALUES ('servico-unico', 'Serviço único', 'servico', 9990, 'unico')`);
  let r = await checkout(token, [{ tipo: 'produto', slug: 'neurasheet' }, { tipo: 'produto', slug: 'servico-unico' }]);
  assert.equal(r.status, 422);
  r = await checkout(token, [{ tipo: 'produto', slug: 'neurasheet' }, { tipo: 'plano', slug: 'core', ciclo: 'anual' }]);
  assert.equal(r.status, 422);
});

test('cartão vira assinatura; a 1ª cobrança libera o produto e tira o desconto das próximas', async () => {
  const p = await t.api('POST', `/pedidos/${pedido.id}/pagar`, {
    token, body: { payment_method_id: 'visa', token: 'tok-ok', installments: 1, payer: { email: 'assinante@example.com' } } });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.equal(p.data.pagamento.status, 'in_process');      // o Mercado Pago cobra logo em seguida
  assert.equal(p.data.pedido.status, 'pendente');
  assert.equal((await t.api('GET', '/manager/resumo', { token })).status, 403);

  const { rows } = await t.db.query('SELECT * FROM subscriptions WHERE pedido_inicial_id = $1', [pedido.id]);
  preapproval = rows[0].gateway_preapproval_id;
  assert.equal(rows[0].status, 'ativa');
  assert.equal(t.assinaturasFalsas.get(preapproval).valor, 1592);

  // 1ª cobrança automática (chega como "payment" com a referência da assinatura)
  t.pagamentosFalsos.set('c1', { id: 'c1', status: 'approved', pedidoId: `sub:${rows[0].id}`, valorCentavos: 1592, moeda: 'BRL' });
  assert.equal((await webhook('payment', 'c1')).status, 200);

  assert.equal((await t.api('GET', `/pedidos/${pedido.id}`, { token })).data.pedido.status, 'pago');
  assert.equal(t.assinaturasFalsas.get(preapproval).valor, 1990, 'renovações no valor cheio');
  assert.equal((await t.api('GET', '/pedidos/desconto', { token })).data.percentual, 0, 'desconto só uma vez');
  const d = dias(await expiraNeurasheet(token));
  assert.ok(d > 27 && d < 32, `acesso de ~1 mês (${d})`);
});

test('renovação automática: cada cobrança aprovada estende o acesso, sem duplicar', async () => {
  const antes = await expiraNeurasheet(token);
  t.cobrancasFalsas.set('a2', { id: 'a2', preapprovalId: preapproval, paymentId: 'c2' });
  t.pagamentosFalsos.set('c2', { id: 'c2', status: 'approved', pedidoId: undefined, valorCentavos: 1990, moeda: 'BRL' });

  // O mesmo aviso repetido, e pelos dois tópicos, vira um pedido só
  assert.equal((await webhook('subscription_authorized_payment', 'a2')).status, 200);
  assert.equal((await webhook('subscription_authorized_payment', 'a2')).status, 200);
  const { rows } = await t.db.query(
    `SELECT o.* FROM orders o JOIN subscriptions s ON s.id = o.subscription_id WHERE s.gateway_preapproval_id = $1 ORDER BY o.created_at`,
    [preapproval]);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].status, 'pago');
  assert.equal(rows[1].total_centavos, 1990);

  const depois = await expiraNeurasheet(token);
  const somou = (new Date(depois) - new Date(antes)) / 86400000;
  assert.ok(somou > 27 && somou < 32, `renovação soma ~1 mês (${somou})`);

  const lista = await t.api('GET', '/pedidos', { token });
  assert.equal(lista.data.pedidos.filter((p) => p.recorrente && p.status === 'pago').length, 2);
});

test('cobrança recusada não libera nada (o Mercado Pago tenta de novo sozinho)', async () => {
  t.cobrancasFalsas.set('a3', { id: 'a3', preapprovalId: preapproval, paymentId: 'c3' });
  t.pagamentosFalsos.set('c3', { id: 'c3', status: 'rejected', valorCentavos: 1990, moeda: 'BRL' });
  await webhook('subscription_authorized_payment', 'a3');
  const { rows } = await t.db.query(`SELECT count(*)::int AS n FROM orders WHERE gateway_payment_id = 'c3'`);
  assert.equal(rows[0].n, 0);
});

test('mudança de status da assinatura no Mercado Pago aparece na conta', async () => {
  Object.assign(t.assinaturasFalsas.get(preapproval), { status: 'pausada', statusBruto: 'paused' });
  await webhook('subscription_preapproval', preapproval);
  let r = await t.api('GET', '/pedidos/assinaturas', { token });
  assert.equal(r.data.assinaturas[0].status, 'pausada');
  Object.assign(t.assinaturasFalsas.get(preapproval), { status: 'ativa', statusBruto: 'authorized' });
  await webhook('subscription_preapproval', preapproval);
  r = await t.api('GET', '/pedidos/assinaturas', { token });
  assert.equal(r.data.assinaturas[0].status, 'ativa');
});

test('cancelar para as próximas cobranças, mas o acesso pago continua', async () => {
  const lista = await t.api('GET', '/pedidos/assinaturas', { token });
  assert.equal(lista.data.assinaturas.length, 1);
  assert.equal(lista.data.assinaturas[0].valor, 1990);

  const outro = await conta('curioso@example.com');
  const id = lista.data.assinaturas[0].id;
  assert.equal((await t.api('POST', `/pedidos/assinaturas/${id}/cancelar`, { token: outro })).status, 404);

  const r = await t.api('POST', `/pedidos/assinaturas/${id}/cancelar`, { token });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.assinatura.status, 'cancelada');
  assert.equal(t.assinaturasFalsas.get(preapproval).status, 'cancelada');

  const perfil = await t.api('GET', '/usuarios/perfil', { token });
  assert.ok(perfil.data.usuario.produtos.includes('neurasheet'), 'o mês já pago continua valendo');
});

test('dois pedidos com desconto: depois que um é pago, o outro precisa ser refeito', async () => {
  const tk = await conta('esperto@example.com');
  const a = await checkout(tk, [{ tipo: 'produto', slug: 'neurasheet' }]);
  const b = await checkout(tk, [{ tipo: 'produto', slug: 'servico-unico' }]);
  assert.ok(a.data.pedido.desconto > 0 && b.data.pedido.desconto > 0);

  assert.equal((await t.pagarAssinatura(tk, a.data.pedido.id)).data.pedido.status, 'pago');
  const r = await t.api('POST', `/pedidos/${b.data.pedido.id}/pagar`, {
    token: tk, body: { payment_method_id: 'pix', payer: { email: 'esperto@example.com' } } });
  assert.equal(r.status, 409);

  const c = await checkout(tk, [{ tipo: 'produto', slug: 'servico-unico' }]);
  assert.equal(c.data.pedido.desconto, 0);
  assert.equal(c.data.pedido.total, c.data.pedido.subtotal);
});
