/** A migration 013 roda num banco que já tem clientes, pedidos e assinaturas. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');

test('013: tira os pacotes, para a assinatura de compra devolvida e não mexe em quem está em dia', async () => {
  const pg = new PGlite();
  const dir = path.join(__dirname, '../../src/db/migrations');
  const arquivos = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of arquivos.filter((x) => x < '013')) await pg.exec(fs.readFileSync(path.join(dir, f), 'utf8'));

  const { rows: [u] } = await pg.query(`INSERT INTO users (nome, email, senha_hash, plano) VALUES ('Ana', 'ana@example.com', 'x', 'core') RETURNING id`);
  const criar = async (pedido, assinatura) => {
    const { rows: [o] } = await pg.query(`INSERT INTO orders (user_id, status, total_centavos) VALUES ($1, $2, 14990) RETURNING id`, [u.id, pedido]);
    const { rows: [s] } = await pg.query(`INSERT INTO subscriptions (user_id, pedido_inicial_id, status, ciclo, valor_centavos, descricao, cancelada_em)
      VALUES ($1, $2, $3::text, 'mensal', 14990, 'Plano Core (mensal)', CASE WHEN $3::text = 'cancelada' THEN now() END) RETURNING id`, [u.id, o.id, assinatura]);
    return s.id;
  };
  const emDia = await criar('pago', 'ativa');
  const devolvida = await criar('reembolsado', 'ativa');
  const cancelada = await criar('pago', 'cancelada');
  for (const f of arquivos.filter((x) => x >= '013')) await pg.exec(fs.readFileSync(path.join(dir, f), 'utf8'));

  const sub = async (id) => (await pg.query('SELECT status, gateway_cancelada_em FROM subscriptions WHERE id = $1', [id])).rows[0];
  assert.equal((await sub(emDia)).status, 'ativa');
  assert.deepEqual(await sub(devolvida), { status: 'cancelada', gateway_cancelada_em: null });
  assert.ok((await sub(cancelada)).gateway_cancelada_em, 'essa o Mercado Pago já tinha confirmado');
  const { rows } = await pg.query(`SELECT slug FROM products WHERE ativo AND slug LIKE 'pacote-%'`);
  assert.deepEqual(rows, []);
  await pg.close();
});
