/**
 * Acesso ao PostgreSQL (Neon em produção).
 *
 * Todo o backend usa só duas funções daqui:
 *   db.query(sql, params)        → { rows, rowCount }
 *   db.transaction(async (tx) => { await tx.query(...) })
 *
 * Nos testes, `db.useDriver()` troca o Pool do `pg` por um banco em memória (PGlite),
 * sem precisar mudar nenhum repositório.
 */
const { Pool } = require('pg');
const env = require('../config/env');

let driver = null;

function createPgDriver() {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    // Neon exige SSL. Em um Postgres local (localhost) o SSL fica desligado.
    ssl: /localhost|127\.0\.0\.1/.test(env.DATABASE_URL) ? false : { rejectUnauthorized: true },
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on('error', (err) => console.error('❌ Erro inesperado no pool do Postgres:', err.message));

  return {
    query: (text, params) => pool.query(text, params),
    exec: (text) => pool.query(text),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (t, p) => client.query(t, p) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    end: () => pool.end(),
  };
}

function getDriver() {
  if (!driver) {
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL não definida. Veja backend/.env.example.');
    driver = createPgDriver();
  }
  return driver;
}

module.exports = {
  query: (text, params) => getDriver().query(text, params),
  exec: (text) => getDriver().exec(text),
  transaction: (fn) => getDriver().transaction(fn),
  async ping() {
    await getDriver().query('SELECT 1');
    return true;
  },
  async close() {
    if (driver) await driver.end();
    driver = null;
  },
  /** Usado pelos testes para injetar outro driver com a mesma interface. */
  useDriver(d) { driver = d; },
};
