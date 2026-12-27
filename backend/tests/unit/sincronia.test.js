/** Sincronia de uma conta depois do pagamento: junta mudanças seguidas e nunca derruba quem chamou. */
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const neuraflow = require('../../src/services/neuraflow.service');
const users = require('../../src/repositories/users.repo');
const sincronia = require('../../src/services/sincronia.service');

const originais = { chamar: neuraflow.chamar, findById: users.findById, productSlugs: users.productSlugs, erro: console.error };
afterEach(() => {
  neuraflow.chamar = originais.chamar; users.findById = originais.findById; users.productSlugs = originais.productSlugs;
  console.error = originais.erro;
});
const pausa = (ms) => new Promise((r) => { setTimeout(r, ms); });

test('várias mudanças da mesma conta viram um aviso só, com o plano e os produtos do momento do envio', async () => {
  const chamadas = [];
  let plano = 'gratuito';
  users.findById = async (id) => ({ id, plano });
  users.productSlugs = async () => ['neurabot'];
  neuraflow.chamar = async (metodo, caminho, { user, produtos }) => { chamadas.push([metodo, caminho, user.id, user.plano, produtos]); };
  sincronia.agendar('a', 20);
  sincronia.agendar('a', 20);
  sincronia.agendar('b', 20);
  plano = 'core';   // a transação do pagamento terminou durante a espera
  await pausa(80);
  assert.deepEqual(chamadas.sort((x, y) => x[2].localeCompare(y[2])), [
    ['GET', '/v1/neura/recursos', 'a', 'core', ['neurabot']], ['GET', '/v1/neura/recursos', 'b', 'core', ['neurabot']]]);
});

test('neura-api fora do ar: registra e segue', async () => {
  users.findById = async (id) => ({ id, plano: 'core' });
  users.productSlugs = async () => [];
  neuraflow.chamar = async () => { throw new Error('fora do ar'); };
  console.error = () => {};
  assert.equal(await sincronia.sincronizarConta('a'), false);
});
