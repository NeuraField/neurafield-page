/** Depoimentos: o cliente escreve, a equipe aprova e só então aparece na lista pública. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
let dono;
before(async () => {
  t = await require('../helpers/setup').iniciar();
  dono = await conta('chefe@example.com');   // ADMIN_EMAILS dos testes = dono
  await t.confirmarEmail('chefe@example.com');
});
after(async () => { await t.encerrar(); });

async function conta(email) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Pessoa', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}
const depo = { nomeExibido: 'Ana S.', detalhe: 'Loja da Ana', nota: 5, texto: 'O NeuraBot responde meus clientes de madrugada.' };

test('precisa estar logado e com e-mail confirmado', async () => {
  assert.equal((await t.api('PUT', '/depoimentos/meu', { body: depo })).status, 401);
  const c = await conta('semconfirmar@example.com');
  const r = await t.api('PUT', '/depoimentos/meu', { token: c.token, body: depo });
  assert.equal(r.status, 403);
});

test('fluxo: escreve, fica pendente, equipe aprova, aparece no site; editar volta a pendente', async () => {
  const c = await conta('ana@example.com');
  await t.db.query('UPDATE users SET email_verificado = true WHERE id = $1', [c.usuario.id]);

  assert.equal((await t.api('PUT', '/depoimentos/meu', { token: c.token, body: { ...depo, texto: 'curto' } })).status, 400);
  assert.equal((await t.api('PUT', '/depoimentos/meu', { token: c.token, body: { ...depo, nota: 6 } })).status, 400);

  let r = await t.api('PUT', '/depoimentos/meu', { token: c.token, body: depo });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.depoimento.status, 'pendente');
  assert.deepEqual((await t.api('GET', '/depoimentos')).data, [], 'pendente não aparece no site');

  // Cliente comum não modera
  assert.equal((await t.api('GET', '/nf-painel/depoimentos', { token: c.token })).status, 403);
  const lista = (await t.api('GET', '/nf-painel/depoimentos', { token: dono.token })).data;
  assert.equal(lista.length, 1);
  assert.equal(lista[0].email, 'ana@example.com');
  assert.equal((await t.api('PATCH', `/nf-painel/depoimentos/${lista[0].id}`, { token: dono.token, body: { status: 'aprovado' } })).status, 200);

  const site = (await t.api('GET', '/depoimentos')).data;
  assert.equal(site.length, 1);
  assert.equal(site[0].texto, depo.texto);
  assert.equal(site[0].email, undefined, 'o site não mostra o e-mail');

  r = await t.api('PUT', '/depoimentos/meu', { token: c.token, body: { ...depo, texto: 'Mudei de ideia, agora uso o NeuraSheet também.' } });
  assert.equal(r.data.depoimento.status, 'pendente');
  assert.deepEqual((await t.api('GET', '/depoimentos')).data, []);

  assert.equal((await t.api('DELETE', '/depoimentos/meu', { token: c.token })).status, 200);
  assert.equal((await t.api('GET', '/depoimentos/meu', { token: c.token })).data.depoimento, null);
});
