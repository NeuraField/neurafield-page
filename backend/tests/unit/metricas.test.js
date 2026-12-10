const { test } = require('node:test');
const assert = require('node:assert/strict');

const { calcularUsuarios, despesasPorCategoria, resumirPagamentos, somaMes } = require('../../src/services/metricas.service');

const item = (user, mes, valor, ciclo = 'mensal', slug = 'essencial', extra = {}) => ({
  user_id: user, pago_em: `${mes}-10T12:00:00Z`, order_id: `${user}-${mes}-${slug}`, order_total: valor, itens_total: valor,
  item_valor: valor, ciclo, tipo: 'plano', slug, nome: slug, ...extra,
});
const MESES = ['2026-01', '2026-02', '2026-03', '2026-04'];

test('somaMes vira o ano', () => {
  assert.equal(somaMes('2026-12', 1), '2027-01');
  assert.equal(somaMes('2026-01', -1), '2025-12');
});

test('novos, recorrentes, perdidos, voltaram e churn', () => {
  const r = calcularUsuarios([
    item('a', '2026-01', 1000), item('a', '2026-02', 1000), item('a', '2026-03', 1000),
    item('b', '2026-01', 1000),                              // sai em fevereiro
    item('b', '2026-03', 1000),                              // volta em março
    item('c', '2026-02', 1000), item('c', '2026-03', 1000), item('c', '2026-04', 1000),
  ], MESES);
  const [jan, fev, mar, abr] = r.serie;
  assert.deepEqual([jan.pagantes, jan.novos, jan.recorrentes], [2, 2, 0]);
  assert.deepEqual([fev.pagantes, fev.novos, fev.recorrentes, fev.perdidos], [2, 1, 1, 1]);
  assert.equal(fev.churn, 0.5);
  assert.deepEqual([mar.pagantes, mar.recorrentes, mar.voltaram], [3, 2, 1]);
  assert.deepEqual([abr.pagantes, abr.perdidos], [1, 2]);
  assert.equal(jan.mrr, 2000);
  assert.equal(jan.arpu, 1000);
});

test('plano anual conta 12 meses e entra no MRR dividido por 12', () => {
  const r = calcularUsuarios([item('a', '2026-01', 12000, 'anual')], MESES);
  assert.deepEqual(r.serie.map((s) => s.pagantes), [1, 1, 1, 1]);
  assert.deepEqual(r.serie.map((s) => s.mrr), [1000, 1000, 1000, 1000]);
  assert.equal(r.serie[3].recorrentes, 1);
  assert.equal(r.churnMedio, 0);
});

test('desconto é repartido, brinde não conta e compra única não entra no MRR', () => {
  const r = calcularUsuarios([
    item('a', '2026-01', 2000, 'mensal', 'essencial', { order_total: 1000, itens_total: 2000 }),   // 50% de desconto
    item('b', '2026-01', 0),
    item('c', '2026-01', 5000, 'unico', 'pacote', { tipo: 'produto' }),
  ], MESES);
  assert.equal(r.serie[0].pagantes, 2);
  assert.equal(r.serie[0].mrr, 1000);
  assert.deepEqual(r.porItem.map((p) => p.slug).sort(), ['essencial', 'pacote']);
});

test('mês atual: quem ainda está no período pago não conta como perdido, e renovar não dobra o MRR', () => {
  const hoje = new Date('2026-04-09T12:00:00Z');
  const r = calcularUsuarios([
    item('a', '2026-03', 1000),                                                        // pagou 10/03: acesso até 10/04
    { ...item('b', '2026-03', 1000), pago_em: '2026-03-05T12:00:00Z' },                // acesso até 05/04: já venceu
    item('c', '2026-03', 1000), { ...item('c', '2026-04', 1000), pago_em: '2026-04-08T12:00:00Z' },   // já renovou
  ], MESES, [], hoje);
  const abr = r.serie[3];
  assert.equal(abr.pagantes, 2);
  assert.equal(abr.perdidos, 1);
  assert.equal(abr.recorrentes, 2);
  assert.equal(abr.mrr, 2000);
});

test('coortes: retenção dos que começaram em janeiro', () => {
  const r = calcularUsuarios([
    item('a', '2026-01', 1000), item('a', '2026-02', 1000),
    item('b', '2026-01', 1000),
  ], MESES);
  assert.equal(r.coortes[0].tamanho, 2);
  assert.deepEqual(r.coortes[0].retencao, [1, 0.5, 0, 0]);
});

test('despesas recorrentes repetem por categoria', () => {
  const d = despesasPorCategoria([
    { categoria: 'infraestrutura', valor_centavos: 500, mes: '2026-02-01', recorrente: true },
    { categoria: 'marketing', valor_centavos: 300, mes: '2026-03-01', recorrente: false },
  ], MESES);
  assert.deepEqual(d.map((m) => m.total), [0, 500, 800, 500]);
  assert.equal(d[2].porCategoria.marketing, 300);
});

test('Mercado Pago: soma bruto, taxas e líquido por mês e por meio', () => {
  const s = resumirPagamentos([
    { data: '2026-02-03T10:00:00Z', status: 'approved', metodo: 'pix', bruto: 1000, taxas: 10, liquido: 990, reembolsado: 0 },
    { data: '2026-02-05T10:00:00Z', status: 'approved', metodo: 'credit_card', bruto: 2000, taxas: 100, liquido: 1900, reembolsado: 0 },
    { data: '2026-02-06T10:00:00Z', status: 'rejected', metodo: 'credit_card', bruto: 9999, taxas: 0, liquido: 0, reembolsado: 0 },
  ], MESES);
  assert.deepEqual({ ...s[1], porMetodo: undefined },
    { mes: '2026-02', bruto: 3000, taxas: 110, liquido: 2890, reembolsado: 0, pagamentos: 2, porMetodo: undefined });
  assert.deepEqual(s[1].porMetodo, { pix: 1000, credit_card: 2000 });
});
