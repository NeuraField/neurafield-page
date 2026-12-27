/** Exclusão da conta: confere senha, cancela assinatura, apaga os dados e anonimiza quem tem pedidos (registro fiscal). */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
before(async () => { t = await require('../helpers/setup').iniciar(); });
after(async () => { await t.encerrar(); });

async function conta(email) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente Teste', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}
const excluir = (token, body) => t.api('DELETE', '/usuarios/conta', { token, body });
const OK = { senha: 'senhaForte123', confirmacao: 'EXCLUIR' };

test('pede senha certa e a palavra EXCLUIR; o dono não se exclui pelo site', async () => {
  const c = await conta('quase@example.com');
  assert.equal((await excluir(c.token, { senha: 'senhaForte123' })).status, 400);
  assert.equal((await excluir(c.token, { ...OK, senha: 'errada123' })).status, 422);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: c.token })).status, 200, 'nada foi apagado');

  const dono = await conta('chefe@example.com');   // ADMIN_EMAILS dos testes
  await t.confirmarEmail('chefe@example.com');
  assert.equal((await excluir(dono.token, OK)).status, 409);
});

test('conta sem compras some de vez e o e-mail fica livre de novo', async () => {
  const c = await conta('sai@example.com');
  await t.db.query('UPDATE users SET email_verificado = true WHERE id = $1', [c.usuario.id]);
  await t.api('PUT', '/depoimentos/meu', { token: c.token, body: { nomeExibido: 'Sai', nota: 4, texto: 'Texto com mais de vinte letras aqui.' } });

  const r = await excluir(c.token, OK);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal((await t.db.query('SELECT 1 FROM users WHERE id = $1', [c.usuario.id])).rowCount, 0);
  assert.equal((await t.db.query('SELECT 1 FROM depoimentos WHERE user_id = $1', [c.usuario.id])).rowCount, 0);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: c.token })).status, 401, 'o login antigo para de valer');
  assert.equal((await t.api('POST', '/auth/login', { body: { email: 'sai@example.com', senha: 'senhaForte123' } })).status, 401);
  await conta('sai@example.com');
});

test('conta com assinatura: cancela no Mercado Pago, guarda o pedido sem dados pessoais', async () => {
  const c = await conta('pagou@example.com');
  const pedido = await t.api('POST', '/pedidos/checkout', { token: c.token, body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  assert.equal((await t.pagarAssinatura(c.token, pedido.data.pedido.id)).data.pedido.status, 'pago');

  const r = await excluir(c.token, OK);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const { rows: [sub] } = await t.db.query('SELECT status, gateway_preapproval_id FROM subscriptions WHERE user_id = $1', [c.usuario.id]);
  assert.equal(sub.status, 'cancelada');
  assert.equal(t.assinaturasFalsas.get(sub.gateway_preapproval_id).status, 'cancelada', 'cancelou no Mercado Pago');

  const { rows: [u] } = await t.db.query('SELECT nome, email, ativo, foto_url FROM users WHERE id = $1', [c.usuario.id]);
  assert.equal(u.nome, 'Conta excluída');
  assert.ok(!u.email.includes('pagou'));
  assert.equal(u.ativo, false);
  assert.equal((await t.db.query("SELECT 1 FROM orders WHERE user_id = $1 AND status = 'pago'", [c.usuario.id])).rowCount, 1, 'registro fiscal fica');
  assert.equal((await t.db.query('SELECT 1 FROM user_products WHERE user_id = $1', [c.usuario.id])).rowCount, 0);
  assert.equal((await t.api('POST', '/auth/login', { body: { email: 'pagou@example.com', senha: 'senhaForte123' } })).status, 401);
});
