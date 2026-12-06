const { test } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.EMAIL_CHECK_MX = 'false';
const { validarEmail } = require('../../src/services/emailDomain.service');

test('aceita e normaliza e-mail válido', async () => {
  assert.deepEqual(await validarEmail('  Joao@Empresa.com.br '), { ok: true, email: 'joao@empresa.com.br' });
});

test('recusa formato inválido', async () => {
  for (const e of ['', 'semarroba', 'a@b', 'a@.com', 'a b@c.com']) {
    assert.equal((await validarEmail(e)).ok, false, e);
  }
});

test('recusa e-mail temporário', async () => {
  assert.match((await validarEmail('x@yopmail.com')).motivo, /temporários/);
});

test('sugere correção de digitação', async () => {
  assert.equal((await validarEmail('maria@hotmial.com')).motivo, 'Você quis dizer maria@hotmail.com?');
});
