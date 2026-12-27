/** Assinatura do webhook do Mercado Pago, datas do acesso e o hash dos benefícios de uma vez só. */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-de-teste';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const env = require('../../src/config/env');
const mp = require('../../src/services/mercadopago.service');
const acesso = require('../../src/services/acesso.service');
const beneficios = require('../../src/services/beneficios.service');
const { limiteDesistencia } = require('../../src/services/orders.service');

test('webhook: vale o ts em segundos, em milissegundos e atrasado; assinatura errada não passa', () => {
  env.MP_WEBHOOK_SECRET = 'segredo-do-webhook';
  const pedido = (ts, segredo = env.MP_WEBHOOK_SECRET) => {
    const v1 = crypto.createHmac('sha256', segredo).update(`id:123;request-id:req-1;ts:${ts};`).digest('hex');
    return { headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'req-1' } };
  };
  const agora = Date.now();
  assert.equal(mp.assinaturaValida(pedido(Math.floor(agora / 1000)), '123'), true, 'segundos (10 dígitos)');
  assert.equal(mp.assinaturaValida(pedido(agora), '123'), true, 'milissegundos (13 dígitos)');
  assert.equal(mp.assinaturaValida(pedido(agora - 2 * 86400000), '123'), true, 'reenvio de dois dias atrás');
  assert.equal(mp.assinaturaValida(pedido(agora, 'outro-segredo'), '123'), false);
  assert.equal(mp.assinaturaValida(pedido(agora), '999'), false, 'assinado para outro pagamento');
  env.MP_WEBHOOK_SECRET = '';
});

test('um mês depois de 31/01 é 28/02, e o ano bissexto não estoura', () => {
  const soma = (d, c) => acesso.somarCiclo(new Date(d), c).toISOString().slice(0, 10);
  assert.equal(soma('2027-01-31T12:00:00Z', 'mensal'), '2027-02-28');
  assert.equal(soma('2027-01-15T12:00:00Z', 'mensal'), '2027-02-15');
  assert.equal(soma('2028-02-29T12:00:00Z', 'anual'), '2029-02-28');
});

test('desistência: até o fim do 7º dia no horário de Brasília', () => {
  assert.equal(limiteDesistencia('2027-01-01T15:00:00Z').toISOString(), '2027-01-09T02:59:59.999Z');
  assert.equal(limiteDesistencia('2027-01-02T01:00:00Z').toISOString(), '2027-01-09T02:59:59.999Z', '22h do dia 1º em Brasília');
});

test('o mesmo Gmail escrito de outro jeito é a mesma pessoa', () => {
  assert.equal(beneficios.normalizar('Ana.Silva+promo@GoogleMail.com'), 'anasilva@gmail.com');
  assert.equal(beneficios.normalizar('ana.silva+x@empresa.com.br'), 'ana.silva@empresa.com.br');
});
