/** Aceite dos Termos no cadastro e confirmação de e-mail (link, reenvio e troca de e-mail). */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
let verificacao;
before(async () => {
  t = await require('../helpers/setup').iniciar();
  verificacao = require('../../src/services/verificacao.service');
});
after(async () => { await t.encerrar(); });

async function conta(email) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

/** O cadastro grava o token sem esperar: aguarda ele aparecer no banco. */
async function esperarToken(userId) {
  for (let i = 0; i < 50; i += 1) {
    const { rows } = await t.db.query('SELECT 1 FROM email_verificacoes WHERE user_id = $1', [userId]);
    if (rows.length) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('o cadastro não criou o token de confirmação');
}

test('cadastro sem aceitar os Termos é recusado; com aceite guarda data e versão', async () => {
  let r = await t.api('POST', '/auth/cadastro', { body: { nome: 'Sem', email: 'sem@example.com', senha: 'senhaForte123' } });
  assert.equal(r.status, 400);
  assert.match(JSON.stringify(r.data), /Termos de Uso/);
  r = await t.api('POST', '/auth/cadastro', { body: { nome: 'Sem', email: 'sem@example.com', senha: 'senhaForte123', aceiteTermos: false } });
  assert.equal(r.status, 400);

  const { usuario } = await conta('aceitou@example.com');
  assert.equal(usuario.emailVerificado, false);
  const { rows } = await t.db.query('SELECT termos_aceitos_em, termos_versao FROM users WHERE id = $1', [usuario.id]);
  assert.ok(rows[0].termos_aceitos_em);
  assert.equal(rows[0].termos_versao, require('../../src/config/env').TERMOS_VERSAO);
});

test('link de confirmação confirma o e-mail uma vez só', async () => {
  const { token, usuario } = await conta('confirma@example.com');
  const link = await verificacao.criarToken(usuario);

  let r = await t.api('POST', '/auth/verificar-email', { body: { token: link } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(r.data.usuario.emailVerificado, true);

  r = await t.api('POST', '/auth/verificar-email', { body: { token: link } });
  assert.equal(r.status, 400);
  // Já confirmado: não reenvia
  assert.equal((await t.api('POST', '/usuarios/verificar-email/reenviar', { token })).status, 409);
});

test('link vencido ou inventado não confirma', async () => {
  const { usuario } = await conta('vencido@example.com');
  const link = await verificacao.criarToken(usuario);
  await t.db.query("UPDATE email_verificacoes SET expira_em = now() - interval '1 minute' WHERE user_id = $1", [usuario.id]);
  assert.equal((await t.api('POST', '/auth/verificar-email', { body: { token: link } })).status, 400);
  assert.equal((await t.api('POST', '/auth/verificar-email', { body: { token: 'a'.repeat(64) } })).status, 400);
  assert.equal((await t.api('POST', '/auth/verificar-email', { body: { token: 'nao-e-hex' } })).status, 400);
});

test('trocar de e-mail desconfirma, e o link do e-mail antigo não confirma o novo', async () => {
  const { token, usuario } = await conta('antigo@example.com');
  const linkAntigo = await verificacao.criarToken(usuario);
  await esperarToken(usuario.id);
  await t.db.query("UPDATE email_verificacoes SET created_at = now() - interval '2 minutes' WHERE user_id = $1", [usuario.id]);
  await t.db.query('UPDATE users SET email_verificado = true WHERE id = $1', [usuario.id]);

  let r = await t.api('PATCH', '/usuarios/perfil', { token, body: { email: 'novo@example.com', senha: 'senhaForte123' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.usuario.emailVerificado, false);

  assert.equal((await t.api('POST', '/auth/verificar-email', { body: { token: linkAntigo } })).status, 400);
  r = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(r.data.usuario.emailVerificado, false, 'o link antigo não pode confirmar o e-mail novo');
});

test('reenviar o link: no máximo um por minuto', async () => {
  const { token, usuario } = await conta('reenvia@example.com');
  await esperarToken(usuario.id);
  // Logo depois do cadastro ainda não pode
  let r = await t.api('POST', '/usuarios/verificar-email/reenviar', { token });
  assert.equal(r.status, 429);

  await t.db.query("UPDATE email_verificacoes SET created_at = now() - interval '2 minutes' WHERE user_id = $1", [usuario.id]);
  r = await t.api('POST', '/usuarios/verificar-email/reenviar', { token });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal((await t.api('POST', '/usuarios/verificar-email/reenviar', { token })).status, 429);
});

test('5 links por dia por conta, somando reenvio e troca de e-mail', async () => {
  const { token, usuario } = await conta('teimosa@example.com');
  await esperarToken(usuario.id);
  const depois = () => t.db.query("UPDATE email_verificacoes SET created_at = now() - interval '2 minutes' WHERE user_id = $1", [usuario.id]);
  for (let i = 0; i < 5; i += 1) {
    await depois();
    assert.equal((await t.api('POST', '/usuarios/verificar-email/reenviar', { token })).status, 200);
  }
  await depois();
  const troca = await t.api('PATCH', '/usuarios/perfil', { token, body: { email: 'vizinha@example.com', senha: 'senhaForte123' } });
  assert.equal(troca.status, 429);
  assert.match(troca.data.erro, /spam/);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).data.usuario.email, 'teimosa@example.com', 'o e-mail não muda sem o link');
});

test('e-mail de dono só confirma com a própria conta aberta, e o link continua valendo', async () => {
  const estranho = await conta('chefe@example.com');   // cadastrado por quem não é o chefe
  const link = await verificacao.criarToken(estranho.usuario);
  let r = await t.api('POST', '/auth/verificar-email', { body: { token: link } });
  assert.deepEqual([r.status, r.data.campo], [403, 'login']);
  const outra = await conta('qualquer@example.com');
  assert.equal((await t.api('POST', '/auth/verificar-email', { token: outra.token, body: { token: link } })).status, 403);
  r = await t.api('POST', '/auth/verificar-email', { token: estranho.token, body: { token: link } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
});

test('nome no e-mail: só entra se parecer um nome', () => {
  const { comNome } = require('../../src/services/email.service');
  assert.equal(comNome('Olá', 'José da Silva'), 'Olá, José');
  assert.equal(comNome('Olá', "  D'Ávila Souza"), "Olá, D'Ávila");
  for (const golpe of ['Ganhe500Reais agora', 'site.com', 'https://golpe.com', '<b>oi</b>', 'x', 'a'.repeat(40), '']) {
    assert.equal(comNome('Olá', golpe), 'Olá', golpe);
  }
});
