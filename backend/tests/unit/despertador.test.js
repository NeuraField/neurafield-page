const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const neuraflow = require('../../src/services/neuraflow.service');
const despertador = require('../../src/services/despertador.service');

const original = neuraflow.chamar;
afterEach(() => { neuraflow.chamar = original; despertador.parar(); });

test('acorda dois minutos antes do post, na hora se já venceu, e nunca sem post agendado', () => {
  const agora = Date.parse('2027-01-10T12:00:00Z');
  assert.equal(despertador.espera('2027-01-10T12:30:00+00:00', agora), 28 * 60_000);
  assert.equal(despertador.espera('2027-01-10T09:01:00-03:00', agora), 0);
  assert.equal(despertador.espera('2027-01-10T08:00:00+00:00', agora), 0);
  assert.equal(despertador.espera(null, agora), null);
  assert.equal(despertador.espera('sem data', agora), null);
});

test('pergunta a hora com a chave de serviço, sem usuário, uma vez só mesmo com chamadas juntas', async () => {
  const chamadas = [];
  neuraflow.chamar = async (metodo, caminho, opcoes) => { chamadas.push([metodo, caminho, opcoes.user]); return { proximo: null }; };
  const respostas = await Promise.all([despertador.conferir(), despertador.conferir()]);
  assert.deepEqual(respostas, [null, null]);
  assert.deepEqual(chamadas, [['GET', '/interno/wave/proximo', undefined]]);
});

test('neura-api fora do ar não derruba quem chamou', async () => {
  neuraflow.chamar = async () => { throw new Error('fora do ar'); };
  assert.equal(await despertador.conferir(), undefined);
});
