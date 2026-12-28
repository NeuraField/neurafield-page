/**
 * Compra dos produtos NeuraFlow pelo site: conta gerenciada (NeuraBot/NeuraWave), formulário de pagamento
 * do Mercado Pago dentro do site, liberação do NeuraManager e configuração de cada produto.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
before(async () => { t = await require('../helpers/setup').iniciar(); });
after(async () => { await t.encerrar(); });

async function conta(email) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.token;
}
const CARTAO = { payment_method_id: 'visa', token: 'tok-ok', installments: 1, issuer_id: '25', payer: { email: 'pagador@example.com' } };
const BOT = { usuario: '@padaria.exemplo', email: 'contato@padaria.com', redes: ['whatsapp', 'instagram'] };

test('NeuraPlace mostra os produtos da NeuraFlow e não os de exemplo', async () => {
  const { data } = await t.api('GET', '/produtos?avulsos=false');
  const slugs = data.produtos.map((p) => p.slug);
  assert.deepEqual(slugs.filter((s) => s.startsWith('neura')).sort(), ['neurabot', 'neurasheet', 'neurawave']);
  assert.ok(!slugs.some((s) => s.startsWith('produto-')));
});

test('comprar sem conta não é possível', async () => {
  const r = await t.api('POST', '/pedidos/checkout', { body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  assert.equal(r.status, 401);
});

test('a conta gerenciada não é pedida na compra; se vier, é conferida', async () => {
  const token = await conta('exige@example.com');
  let r = await t.api('POST', '/pedidos/checkout', { token, body: { itens: [{ tipo: 'produto', slug: 'neurabot' }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.pedido.itens[0].ativacao, null);

  // Rede que o produto não usa (TikTok no NeuraBot) não conta
  r = await t.api('POST', '/pedidos/checkout', {
    token, body: { itens: [{ tipo: 'produto', slug: 'neurabot', ativacao: { ...BOT, redes: ['tiktok'] } }] } });
  assert.equal(r.status, 422);

  r = await t.api('POST', '/pedidos/checkout', { token, body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  assert.equal(r.status, 201);
});

test('pagar no site com cartão libera o NeuraManager e guarda a conta gerenciada', async () => {
  const token = await conta('ana.bot@example.com');
  const c = await t.api('POST', '/pedidos/checkout', {
    token, body: { itens: [{ tipo: 'produto', slug: 'neurabot', ativacao: BOT }] } });
  assert.equal(c.status, 201, JSON.stringify(c.data));
  assert.equal(c.data.pedido.itens[0].ativacao.usuario, 'padaria.exemplo');      // o @ é tirado
  assert.deepEqual(c.data.pedido.itens[0].ativacao.redes, ['whatsapp']);         // só as redes do NeuraBot
  assert.match(c.data.checkoutUrl, /subscriptions/);   // produto mensal: assinatura no Mercado Pago
  assert.equal((await t.api('GET', '/manager/resumo', { token })).status, 403);

  // Cartão recusado: a assinatura não nasce e o pedido continua esperando outro cartão
  let p = await t.api('POST', `/pedidos/${c.data.pedido.id}/pagar`, { token, body: { ...CARTAO, token: 'recusar' } });
  assert.equal(p.status, 502, JSON.stringify(p.data));
  assert.equal((await t.api('GET', `/pedidos/${c.data.pedido.id}`, { token })).data.pedido.status, 'pendente');

  // O valor enviado pelo navegador é ignorado: vale o do pedido. O cartão vira assinatura e a 1ª cobrança libera.
  p = await t.pagarAssinatura(token, c.data.pedido.id, { ...CARTAO, transaction_amount: 0.01 });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.equal(p.data.pedido.status, 'pago');

  const perfil = await t.api('GET', '/usuarios/perfil', { token });
  assert.deepEqual(perfil.data.usuario.produtos, ['neurabot']);
  assert.equal(perfil.data.usuario.temAcessoManager, true);

  const resumo = await t.api('GET', '/manager/resumo', { token });
  assert.equal(resumo.status, 200);
  assert.deepEqual(resumo.data.produtos[0].ativacao, { usuario: 'padaria.exemplo', email: 'contato@padaria.com', redes: ['whatsapp'] });

  // Pedido pago não aceita outro pagamento
  p = await t.api('POST', `/pedidos/${c.data.pedido.id}/pagar`, { token, body: CARTAO });
  assert.equal(p.status, 409);
});

test('renovação automática só no cartão; pagando só o período, o Pix fica pendente até o webhook', async () => {
  const token = await conta('pix@example.com');
  const wave = await t.api('POST', '/pedidos/checkout', {
    token, body: { itens: [{ tipo: 'produto', slug: 'neurawave', ativacao: { ...BOT, redes: ['instagram', 'tiktok'] } }] } });
  let p = await t.api('POST', `/pedidos/${wave.data.pedido.id}/pagar`, {
    token, body: { payment_method_id: 'pix', payer: { email: 'pix@example.com' } } });
  assert.equal(p.status, 422, 'produto mensal é cobrado automaticamente no cartão');

  const pacote = await t.api('POST', '/pedidos/checkout', { token, body: { renovacao: 'avulsa', itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  assert.equal(pacote.data.pedido.recorrente, false);
  assert.equal(pacote.data.pedido.itens[0].descricao, 'NeuraSheet, 1 mês');
  p = await t.api('POST', `/pedidos/${pacote.data.pedido.id}/pagar`, {
    token, body: { payment_method_id: 'pix', payer: { email: 'pix@example.com' } } });
  assert.equal(p.data.pedido.status, 'pendente');
  assert.equal(p.data.pagamento.pix.qrCode, '000201-pix-copia-e-cola');

  t.pagamentosFalsos.get(p.data.pagamento.id).status = 'approved';
  await t.api('POST', `/pagamentos/webhook?data.id=${p.data.pagamento.id}&type=payment`, {
    body: { type: 'payment', data: { id: p.data.pagamento.id } } });
  assert.equal((await t.api('GET', `/pedidos/${pacote.data.pedido.id}`, { token })).data.pedido.status, 'pago');
});

test('outro usuário não paga nem simula o pedido alheio; simulação fica desligada por padrão', async () => {
  const dono = await conta('dono.pedido@example.com');
  const intruso = await conta('intruso@example.com');
  const c = await t.api('POST', '/pedidos/checkout', { token: dono, body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  assert.equal((await t.api('POST', `/pedidos/${c.data.pedido.id}/pagar`, { token: intruso, body: CARTAO })).status, 404);
  assert.equal((await t.api('POST', `/pedidos/${c.data.pedido.id}/simular`, { token: dono })).status, 404);
  assert.equal((await t.api('GET', '/pagamentos/config')).data.simulado, false);
});

test('configuração de cada produto: personalizar, acessibilidade e conta gerenciada', async () => {
  const token = await conta('config@example.com');
  const c = await t.api('POST', '/pedidos/checkout', { token, body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }] } });
  await t.pagarAssinatura(token, c.data.pedido.id);

  let r = await t.api('PATCH', '/manager/produtos/neurasheet/config', {
    token, body: { config: { acessibilidade: { textoMaior: true, descreverGraficos: true } } } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await t.api('PATCH', '/manager/produtos/neurasheet/config', {
    token, body: { config: { personalizacao: { apelido: 'Vendas', cor: '#7aa7c7', periodoMetricas: 7 } } } });
  assert.equal(r.data.config.acessibilidade.textoMaior, true);           // seções diferentes se somam
  assert.equal(r.data.config.personalizacao.apelido, 'Vendas');

  r = await t.api('GET', '/manager/produtos/neurasheet/config', { token });
  assert.equal(r.data.config.personalizacao.periodoMetricas, 7);

  // Campo desconhecido, produto não comprado e conta gerenciada no NeuraSheet são recusados
  assert.equal((await t.api('PATCH', '/manager/produtos/neurasheet/config', {
    token, body: { config: { personalizacao: { script: 'x' } } } })).status, 400);
  assert.equal((await t.api('GET', '/manager/produtos/neurabot/config', { token })).status, 403);
  assert.equal((await t.api('PATCH', '/manager/produtos/neurasheet/config', { token, body: { ativacao: BOT } })).status, 422);
});
