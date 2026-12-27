/** NeuraMetrics: GET /nf-painel/metricas (só administrador; Mercado Pago simulado). */
process.env.NEURAFLOW_URL = 'http://127.0.0.1:9';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
let mp;

let t;
before(async () => { t = await require('../helpers/setup').iniciar(); mp = require('../../src/services/mercadopago.service'); });
after(async () => { await t.encerrar(); });

async function conta(email, nome = 'Cliente') {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome, email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

test('métricas: só admin; pagantes, por plano e recebimentos do Mercado Pago', async () => {
  const cliente = await conta('pagante@example.com');
  assert.equal((await t.api('GET', '/nf-painel/metricas', { token: cliente.token })).status, 403);
  const admin = await conta('chefe@example.com', 'Chefe');
  await t.confirmarEmail('chefe@example.com');

  // Um pedido pago do plano mais barato, feito agora
  const { rows: [plano] } = await t.db.query(
    `SELECT id, slug, preco_mensal_centavos FROM plans WHERE preco_mensal_centavos > 0 ORDER BY preco_mensal_centavos LIMIT 1`);
  const { rows: [pedido] } = await t.db.query(
    `INSERT INTO orders (user_id, status, total_centavos, pago_em) VALUES ($1, 'pago', $2, now()) RETURNING id`,
    [cliente.usuario.id, plano.preco_mensal_centavos]);
  await t.db.query(
    `INSERT INTO order_items (order_id, tipo, plan_id, ciclo, descricao, preco_unit_centavos) VALUES ($1, 'plano', $2, 'mensal', 'Plano', $3)`,
    [pedido.id, plano.id, plano.preco_mensal_centavos]);

  const original = mp.listarPagamentos;
  mp.listarPagamentos = async () => [{ id: '1', data: new Date().toISOString(), status: 'approved', metodo: 'pix',
    bruto: plano.preco_mensal_centavos, taxas: 50, liquido: plano.preco_mensal_centavos - 50, reembolsado: 0 }];
  try {
    const r = await t.api('GET', '/nf-painel/metricas?meses=3', { token: admin.token });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.meses.length, 3);
    const agora = r.data.usuarios.serie.at(-1);
    assert.equal(agora.pagantes, 1);
    assert.equal(agora.novos, 1);
    assert.equal(agora.mrr, plano.preco_mensal_centavos);
    assert.equal(r.data.usuarios.porItem[0].slug, plano.slug);
    assert.ok(r.data.usuarios.cadastrados >= 2);
    assert.equal(r.data.financeiro.checkout.at(-1).pagos, 1);
    assert.equal(r.data.financeiro.despesasPorCategoria.length, 3);
    const mpMes = r.data.financeiro.mercadoPago.serie.at(-1);
    assert.equal(mpMes.taxas, 50);
    assert.equal(mpMes.porMetodo.pix, plano.preco_mensal_centavos);
  } finally {
    mp.listarPagamentos = original;
  }
});
