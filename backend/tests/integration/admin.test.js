/** Permissões de administrador: só e-mails autorizados criam, editam e excluem itens do catálogo. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciar } = require('../helpers/setup');

let t;
let admin;
let comum;
before(async () => {
  t = await iniciar();
  const cad = (nome, email) => t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome, email, senha: 'senhaForte123' } });
  await cad('Chefe', 'Chefe@example.com');
  await t.confirmarEmail('chefe@example.com');
  admin = (await t.api('POST', '/auth/login', { body: { email: 'chefe@example.com', senha: 'senhaForte123' } })).data;
  comum = (await cad('Bruno', 'bruno@example.com')).data;
});
after(async () => { await t.encerrar(); });

const novo = { nome: 'Análise de Dados Pro', descricao: 'Painéis prontos.', categoria: 'software', preco: 5990 };

test('e-mail em ADMIN_EMAILS recebe papel admin; os outros não', () => {
  assert.equal(admin.usuario.role, 'admin');
  assert.equal(comum.usuario.role, 'user');
});

test('sem login ou sem permissão não altera o catálogo', async () => {
  assert.equal((await t.api('POST', '/produtos', { body: novo })).status, 401);
  assert.equal((await t.api('POST', '/produtos', { body: novo, token: comum.token })).status, 403);
  assert.equal((await t.api('DELETE', '/produtos/qualquer', { token: comum.token })).status, 403);
});

test('admin cria, renomeia, muda o preço e exclui um produto', async () => {
  let r = await t.api('POST', '/produtos', { body: novo, token: admin.token });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const { slug } = r.data.produto;
  assert.equal(slug, 'analise-de-dados-pro');

  r = await t.api('POST', '/produtos', { body: novo, token: admin.token });
  assert.equal(r.data.produto.slug, 'analise-de-dados-pro-2', 'nome repetido ganha slug novo');

  r = await t.api('PATCH', `/produtos/${slug}`, { body: { nome: 'Análise Plus', preco: 7990, destaque: true }, token: admin.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.produto.nome, 'Análise Plus');
  assert.equal(r.data.produto.preco, 7990);
  assert.equal(r.data.produto.slug, slug, 'renomear mantém o endereço');

  r = await t.api('PATCH', `/produtos/${slug}`, { body: { preco: -1 }, token: admin.token });
  assert.equal(r.status, 400);

  assert.equal((await t.api('DELETE', `/produtos/${slug}`, { token: admin.token })).status, 204);
  assert.equal((await t.api('GET', `/produtos/${slug}`)).status, 404);
  assert.equal((await t.api('DELETE', `/produtos/${slug}`, { token: admin.token })).status, 404);
});

test('admin cria, edita e exclui um plano', async () => {
  let r = await t.api('POST', '/planos', {
    body: { nome: 'Startup', precoMensal: 4990, precoAnual: 49900, recursos: ['3 produtos'] }, token: admin.token });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.plano.slug, 'startup');
  assert.equal(r.data.plano.precoAnual, Math.round(4990 * 12 * 0.83), 'anual = 12 mensalidades com 17% de desconto, ignora o enviado');

  r = await t.api('PATCH', '/planos/startup', { body: { precoMensal: 3990, recursos: ['3 produtos', 'Suporte'] }, token: admin.token });
  assert.equal(r.data.plano.precoMensal, 3990);
  assert.equal(r.data.plano.precoAnual, Math.round(3990 * 12 * 0.83), 'mudar o mensal recalcula o anual');
  assert.deepEqual(r.data.plano.recursos, ['3 produtos', 'Suporte']);

  assert.equal((await t.api('DELETE', '/planos/startup', { token: admin.token })).status, 204);
  const lista = (await t.api('GET', '/planos')).data.planos.map((p) => p.slug);
  assert.ok(!lista.includes('startup'));
});
