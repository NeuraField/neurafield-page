/**
 * Testes de ponta a ponta da API: cadastro → login → catálogo → compra → webhook → NeuraManager.
 * Rodam com `npm test`, num PostgreSQL em memória (não mexem no Neon).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('../helpers/setup');

let t;
before(async () => { t = await iniciar(); });
after(async () => { await t.encerrar(); });

const ana = { nome: 'Ana Souza', email: 'Ana.Souza@Example.com', senha: 'senhaForte123' };
let token;

test('GET /health responde sem consultar o banco; /health/banco consulta', async () => {
  const original = t.db.ping;
  let consultas = 0;
  t.db.ping = async () => { consultas += 1; return original(); };
  try {
    const r = await t.api('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.data.status, 'online');
    assert.equal(consultas, 0);
    assert.equal((await t.api('GET', '/health/banco')).data.banco, 'conectado');
    t.db.ping = async () => { throw Object.assign(new Error('cota'), { code: '53000' }); };
    assert.equal((await t.api('GET', '/health/banco')).status, 503);
  } finally { t.db.ping = original; }
});

test('cadastro valida senha fraca', async () => {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, ...ana, senha: 'abc' } });
  assert.equal(r.status, 400);
  assert.match(r.data.erro, /8 caracteres/);
});

test('cadastro recusa e-mail temporário e domínio com erro de digitação', async () => {
  let r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, ...ana, email: 'x@mailinator.com' } });
  assert.equal(r.status, 422);
  r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, ...ana, email: 'ana@gmial.com' } });
  assert.equal(r.status, 422);
  assert.match(r.data.erro, /gmail\.com/);
});

test('cadastro cria a conta, guarda o e-mail em minúsculas e devolve token', async () => {
  const r = await t.api('POST', '/auth/cadastro', { body: { ...ana, aceiteTermos: true } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.ok(r.data.token);
  assert.equal(r.data.usuario.email, 'ana.souza@example.com');
  assert.equal(r.data.usuario.plano, 'gratuito');
  assert.equal(r.data.usuario.temAcessoManager, false);
  assert.equal(r.data.usuario.senha_hash, undefined);
});

test('cadastro duplicado devolve 409', async () => {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, ...ana, email: 'ANA.SOUZA@example.com' } });
  assert.equal(r.status, 409);
});

test('login com senha errada devolve 401 e com senha certa devolve token', async () => {
  let r = await t.api('POST', '/auth/login', { body: { email: ana.email, senha: 'errada123' } });
  assert.equal(r.status, 401);
  r = await t.api('POST', '/auth/login', { body: { email: ana.email, senha: ana.senha } });
  assert.equal(r.status, 200);
  token = r.data.token;
});

test('perfil exige token e devolve o usuário', async () => {
  assert.equal((await t.api('GET', '/usuarios/perfil')).status, 401);
  const r = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(r.status, 200);
  assert.equal(r.data.usuario.nome, 'Ana Souza');
});

test('atualiza nome e e-mail do perfil', async () => {
  const passouUmMinuto = () => t.db.query("UPDATE email_verificacoes SET created_at = now() - interval '2 minutes'");
  let r = await t.api('PATCH', '/usuarios/perfil', { token, body: { nome: 'Ana S.' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.usuario.nome, 'Ana S.');
  assert.equal(r.data.usuario.email, 'ana.souza@example.com');
  // Trocar o e-mail pede a senha; errar não desloga (422, não 401)
  r = await t.api('PATCH', '/usuarios/perfil', { token, body: { email: 'ana.nova@example.com' } });
  assert.equal(r.status, 422);
  assert.equal(r.data.campo, 'senha');
  r = await t.api('PATCH', '/usuarios/perfil', { token, body: { email: 'ana.nova@example.com', senha: 'errada123' } });
  assert.equal(r.status, 422);
  await passouUmMinuto();
  r = await t.api('PATCH', '/usuarios/perfil', { token, body: { email: 'ana.nova@example.com', senha: ana.senha } });
  assert.equal(r.data.usuario.email, 'ana.nova@example.com');
  const voltar = { nome: 'Ana Souza', email: 'ana.souza@example.com', senha: ana.senha };
  await t.espera(async () => (await t.db.query("SELECT 1 FROM email_verificacoes WHERE email = 'ana.nova@example.com'")).rows.length);
  r = await t.api('PATCH', '/usuarios/perfil', { token, body: voltar });
  assert.equal(r.status, 429, 'cada troca manda um link: uma por minuto');
  await passouUmMinuto();
  r = await t.api('PATCH', '/usuarios/perfil', { token, body: voltar });
  assert.equal(r.status, 200);
});

test('preferências são mescladas e validadas', async () => {
  let r = await t.api('PUT', '/usuarios/preferencias', { token, body: { theme: 'light' } });
  assert.equal(r.status, 200);
  r = await t.api('PUT', '/usuarios/preferencias', { token, body: { fontSize: 18 } });
  assert.deepEqual(r.data.preferencias, { theme: 'light', fontSize: 18 });
  r = await t.api('PUT', '/usuarios/preferencias', { token, body: { theme: 'neon' } });
  assert.equal(r.status, 400);
  // Ordem das abas do menu: a lista nova troca a antiga inteira, e só endereços do site entram
  await t.api('PUT', '/usuarios/preferencias', { token, body: { menuOrdem: ['/planos', '/', '/neuraplace'] } });
  r = await t.api('PUT', '/usuarios/preferencias', { token, body: { menuOrdem: ['/neuramanager', '/'] } });
  assert.deepEqual(r.data.preferencias.menuOrdem, ['/neuramanager', '/']);
  for (const menuOrdem of [['https://golpe.com'], ['/planos?x=1'], Array(13).fill('/')]) {
    assert.equal((await t.api('PUT', '/usuarios/preferencias', { token, body: { menuOrdem } })).status, 400);
  }
});

test('troca de senha confere a senha atual', async () => {
  let r = await t.api('PUT', '/usuarios/senha', { token, body: { atual: 'errada', nova: 'outraSenha456' } });
  assert.equal(r.status, 422, 'senha errada não é sessão inválida: 401 deslogaria a pessoa');
  assert.equal(r.data.campo, 'senha');
  r = await t.api('PUT', '/usuarios/senha', { token, body: { atual: ana.senha, nova: 'outraSenha456' } });
  assert.equal(r.status, 200);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).status, 401, 'os outros aparelhos saem por padrão');
  token = r.data.token;
  ana.senha = 'outraSenha456';
});

test('catálogo lista planos e produtos; os pacotes avulsos saíram da vitrine', async () => {
  const planos = await t.api('GET', '/planos');
  assert.equal(planos.data.planos.length, 2);
  assert.equal(planos.data.planos.find((p) => p.destaque).slug, 'core');

  const produtos = await t.api('GET', '/produtos?avulsos=false');
  assert.ok(produtos.data.produtos.every((p) => p.recorrencia !== 'unico'));
  const avulsos = await t.api('GET', '/produtos?avulsos=true');
  assert.equal(avulsos.data.produtos.length, 0);
});

test('NeuraManager fica bloqueado antes da compra', async () => {
  const r = await t.api('GET', '/manager/resumo', { token });
  assert.equal(r.status, 403);
});

let pedidoId;
test('checkout usa o preço do banco e devolve a URL do Mercado Pago', async () => {
  const r = await t.api('POST', '/pedidos/checkout', {
    token, body: { itens: [{ tipo: 'produto', slug: 'neurasheet' }, { tipo: 'plano', slug: 'core', ciclo: 'mensal' }] },
  });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.match(r.data.checkoutUrl, /mercadopago/);
  assert.equal(r.data.pedido.status, 'pendente');
  assert.equal(r.data.pedido.recorrente, true);   // produto mensal + plano mensal = uma assinatura
  assert.equal(r.data.pedido.total, 1990 + 11990);
  pedidoId = r.data.pedido.id;
});

test('checkout recusa dois planos e produto inexistente', async () => {
  let r = await t.api('POST', '/pedidos/checkout', {
    token, body: { itens: [{ tipo: 'plano', slug: 'essencial' }, { tipo: 'plano', slug: 'core' }] },
  });
  assert.equal(r.status, 400);
  r = await t.api('POST', '/pedidos/checkout', { token, body: { itens: [{ tipo: 'produto', slug: 'nao-existe' }] } });
  assert.equal(r.status, 404);
});

test('webhook de pagamento que não existe (simulação do painel) responde 200 e não libera nada', async () => {
  const r = await t.api('POST', '/pagamentos/webhook?data.id=123456&type=payment', { body: { type: 'payment', action: 'payment.updated', data: { id: '123456' } } });
  assert.equal(r.status, 200);
});

test('webhook com valor diferente do pedido NÃO libera nada', async () => {
  t.pagamentosFalsos.set('111', { id: '111', status: 'approved', pedidoId, valorCentavos: 100, moeda: 'BRL' });
  const r = await t.api('POST', '/pagamentos/webhook?data.id=111&type=payment', { body: { type: 'payment', data: { id: '111' } } });
  assert.equal(r.status, 200);
  const p = await t.api('GET', `/pedidos/${pedidoId}`, { token });
  assert.equal(p.data.pedido.status, 'em_analise');
  assert.equal((await t.api('GET', '/manager/resumo', { token })).status, 403);
  // volta o pedido para pendente para o próximo teste
  await t.db.query(`UPDATE orders SET status = 'pendente' WHERE id = $1`, [pedidoId]);
});

test('webhook aprovado libera produto e plano; repetir o aviso não duplica', async () => {
  t.pagamentosFalsos.set('222', { id: '222', status: 'approved', pedidoId, valorCentavos: 13980, moeda: 'BRL' });
  for (let i = 0; i < 2; i++) {
    const r = await t.api('POST', '/pagamentos/webhook?data.id=222&type=payment', {
      body: { type: 'payment', action: 'payment.updated', data: { id: '222' } }, headers: { 'x-request-id': `req-${i}` },
    });
    assert.equal(r.status, 200);
  }
  const p = await t.api('GET', `/pedidos/${pedidoId}`, { token });
  assert.equal(p.data.pedido.status, 'pago');

  const perfil = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(perfil.data.usuario.plano, 'core');
  // O plano Core inclui os três produtos da NeuraFlow
  assert.deepEqual([...perfil.data.usuario.produtos].sort(), ['neurabot', 'neurasheet', 'neurawave']);
  assert.equal(perfil.data.usuario.nivel, 'core');
  assert.equal(perfil.data.usuario.temAcessoManager, true);

  const expira = new Date(perfil.data.usuario.planoExpiraEm);
  const dias = (expira - Date.now()) / 86400000;
  assert.ok(dias > 27 && dias < 32, `plano mensal deveria durar ~1 mês (durou ${dias} dias)`);

  const { rows } = await t.db.query('SELECT count(*)::int AS n FROM user_products');
  assert.equal(rows[0].n, 1);
});

test('NeuraManager libera depois da compra', async () => {
  const r = await t.api('GET', '/manager/resumo', { token });
  assert.equal(r.status, 200);
  assert.equal(r.data.estatisticas.produtosAtivos, 1);
});

test('reembolso revoga o produto e o plano', async () => {
  t.pagamentosFalsos.set('222', { id: '222', status: 'refunded', pedidoId, valorCentavos: 13980, moeda: 'BRL' });
  await t.api('POST', '/pagamentos/webhook?data.id=222&type=payment', { body: { type: 'payment', data: { id: '222' } } });
  const perfil = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(perfil.data.usuario.plano, 'gratuito');
  assert.deepEqual(perfil.data.usuario.produtos, []);
});

test('outro usuário não enxerga o pedido da Ana', async () => {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Bruno', email: 'bruno@example.com', senha: 'senhaBruno1' } });
  const outro = await t.api('GET', `/pedidos/${pedidoId}`, { token: r.data.token });
  assert.equal(outro.status, 404);
});

test('recuperação e redefinição de senha', async () => {
  const r = await t.api('POST', '/auth/recuperar-senha', { body: { email: 'ninguem@example.com' } });
  assert.equal(r.status, 200);   // mesma resposta para e-mail inexistente

  // Simula o link do e-mail criando um token conhecido
  const crypto = require('crypto');
  const tok = crypto.randomBytes(32).toString('hex');
  const { rows } = await t.db.query(`SELECT id FROM users WHERE email = 'ana.souza@example.com'`);
  await t.db.query(
    `INSERT INTO password_resets (user_id, token_hash, expira_em) VALUES ($1, $2, now() + interval '1 hour')`,
    [rows[0].id, crypto.createHash('sha256').update(tok).digest('hex')]);

  let res = await t.api('POST', '/auth/redefinir-senha', { body: { token: tok, senha: 'novaSenha789' } });
  assert.equal(res.status, 200);
  res = await t.api('POST', '/auth/redefinir-senha', { body: { token: tok, senha: 'novaSenha789' } });
  assert.equal(res.status, 400, 'o mesmo link não pode ser usado duas vezes');
  res = await t.api('POST', '/auth/login', { body: { email: ana.email, senha: 'novaSenha789' } });
  assert.equal(res.status, 200);
});
