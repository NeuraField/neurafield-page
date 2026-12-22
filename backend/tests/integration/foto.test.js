/** Foto de perfil: guarda imagem pequena de verdade, recusa SVG, arquivo disfarçado e foto grande demais. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
before(async () => { t = await require('../helpers/setup').iniciar(); });
after(async () => { await t.encerrar(); });

// PNG de 1×1 pixel
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test('salva, devolve no perfil e remove a foto', async () => {
  assert.equal((await t.api('PUT', '/usuarios/foto', { body: { foto: PNG } })).status, 401);
  const c = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Foto Teste', email: 'foto@example.com', senha: 'senhaForte123' } });
  const token = c.data.token;
  let r = await t.api('PUT', '/usuarios/foto', { token, body: { foto: PNG } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.usuario.foto, PNG);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).data.usuario.foto, PNG);

  const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"/>').toString('base64')}`;
  assert.equal((await t.api('PUT', '/usuarios/foto', { token, body: { foto: svg } })).status, 400);
  const disfarcado = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
  assert.equal((await t.api('PUT', '/usuarios/foto', { token, body: { foto: disfarcado } })).status, 422);
  const grande = `data:image/jpeg;base64,${'A'.repeat(250_000)}`;
  assert.equal((await t.api('PUT', '/usuarios/foto', { token, body: { foto: grande } })).status, 400);

  r = await t.api('DELETE', '/usuarios/foto', { token });
  assert.equal(r.status, 200);
  assert.equal(r.data.usuario.foto, null);
});
