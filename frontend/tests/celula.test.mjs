/** node --test tests/celula.test.mjs  (o Node 24 roda o TypeScript de celula.ts direto, sem instalar nada) */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatarCelula, paraCelula } from '../src/lib/celula.ts';

/** Digita tecla a tecla como no componente Celula: o texto é o rascunho, o valor sai sempre do texto inteiro. */
function digitar(texto) {
  let rascunho = '';
  let valor = null;
  for (const tecla of texto) { rascunho += tecla; valor = paraCelula(rascunho); }
  return valor;
}

test('preço digitado tecla a tecla fica certo', () => {
  const casos = { '12,05': 12.05, '25,00': 25, '100,00': 100, '3,05': 3.05, '4,09': 4.09, '0,05': 0.05, '12,50': 12.5,
    '1.200': 1200, '1.200,00': 1200, '1.234.567,89': 1234567.89, '12.05': 12.05, '1.5': 1.5, '-3,5': -3.5, '0': 0, '0.500': 0.5,
    'R$ 45,00': 45, '-R$ 1.045,90': -1045.9, ' 7 ': 7 };
  for (const [texto, valor] of Object.entries(casos)) assert.equal(digitar(texto), valor, texto);
});

test('código, CEP, chave de nota e texto não viram número', () => {
  for (const t of ['00123', '01310100', '01234567890', '3'.repeat(44), '1234567890123456', '+55 11 98765-4321', '12,5,3', '1.50,5',
    '1,234.56', '12 un', '10%', '-', 'Ana ', '1e5']) assert.equal(paraCelula(t), t, t);
  assert.equal(paraCelula('   '), null);
});

test('mostrar não arredonda, não põe ponto de milhar e não muda o texto', () => {
  assert.equal(formatarCelula(1234567.8912), '1234567,8912');
  assert.equal(formatarCelula(0.1234567), '0,1234567');
  assert.equal(formatarCelula(1500), '1500');
  assert.equal(formatarCelula('01310100'), '01310100');
  assert.equal(formatarCelula('1.000'), '1.000');
  assert.equal(formatarCelula(null), '');
  assert.equal(formatarCelula(undefined), '');
  assert.equal(formatarCelula(true), 'Sim');
});

test('mostrar e ler de volta dá o mesmo valor', () => {
  for (const v of [0, 12.05, -3.5, 1200, 1234.567, 999999999999999, '2026-12-01', '00123', 'Pão']) {
    assert.equal(paraCelula(formatarCelula(v)), v);
  }
});

test('data aparece como DD/MM/AAAA e é guardada como AAAA-MM-DD', () => {
  assert.equal(formatarCelula('2026-12-01'), '01/12/2026');
  assert.equal(formatarCelula('2026-12-01T00:00:00'), '01/12/2026');
  assert.equal(formatarCelula('2026-12-01 14:30:00'), '2026-12-01 14:30:00');
  assert.equal(digitar('29/02/2028'), '2028-02-29');
  assert.equal(paraCelula('31/02/2026'), '31/02/2026');
  assert.equal(paraCelula('01/12/26'), '01/12/26');
});
