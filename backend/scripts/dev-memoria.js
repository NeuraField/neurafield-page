/**
 * Sobe a API com um PostgreSQL EM MEMÓRIA (PGlite) — para testar sem precisar do Neon.
 *
 *   npm run dev:memoria
 *
 * Os dados somem quando o servidor para. Não use em produção.
 * Pagamentos: se MP_ACCESS_TOKEN estiver no .env, o checkout usa o Mercado Pago de verdade (credenciais de teste).
 */
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

const { PGlite } = require('@electric-sql/pglite');
const env = require('../src/config/env');
const db = require('../src/db');
const { migrate } = require('../src/db/migrate');

function pgliteDriver(pg) {
  const adapt = (r) => ({ rows: r.rows, rowCount: r.affectedRows || r.rows.length });
  const run = async (q, text, params) => {
    if (params?.length) return adapt(await q.query(text, params));
    const res = await q.exec(text);
    return adapt(res[res.length - 1] || { rows: [] });
  };
  return {
    query: (t, p) => run(pg, t, p),
    exec: (t) => run(pg, t),
    transaction: (fn) => pg.transaction((tx) => fn({ query: (t, p) => run(tx, t, p) })),
    end: () => pg.close(),
  };
}

(async () => {
  db.useDriver(pgliteDriver(new PGlite()));
  await migrate();
  const app = require('../src/app');
  app.listen(env.PORT, () => {
    console.log(`\n⬡  NeuraField API (banco em memória) em http://localhost:${env.PORT}`);
    console.log('⚠️  Os dados são apagados quando o servidor para.\n');
  });
})().catch((err) => { console.error(err); process.exit(1); });
