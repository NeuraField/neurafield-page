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
const estado = require('./estado');

let driver = null;
let injetado = false;

/** Tempo máximo de uma consulta. Sem isto, uma conexão que morre calada deixa o cliente esperando para sempre. */
const TEMPO_CONSULTA = 15_000;
/** Migration pode demorar mais (criar índice numa tabela grande), mas também não pode travar para sempre. */
const TEMPO_MIGRATION = 5 * 60_000;

const CODIGOS_REDE = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE', 'EHOSTUNREACH', 'ENETUNREACH']);

/**
 * O banco está inacessível (e não "a consulta está errada")? Classes do PostgreSQL: 08 conexão, 28 senha recusada,
 * 53 sem recursos (é a do Neon com a cota do mês esgotada), 57 servidor desligando, 58 e XX erro interno do servidor.
 */
function erroDeConexao(err) {
  const codigo = String(err?.code || '');
  if (CODIGOS_REDE.has(codigo)) return true;
  if (/^[0-9A-Z]{5}$/.test(codigo)) return /^(08|28|53|57|58|XX)/.test(codigo);
  return /Connection terminated|connection timeout|timeout exceeded when trying to connect|Query read timeout|not queryable/i.test(err?.message || '');
}

function createPgDriver({ max = env.DB_POOL_MAX, tempo = TEMPO_CONSULTA } = {}) {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    // Neon exige SSL. Em um Postgres local (localhost) o SSL fica desligado.
    ssl: /localhost|127\.0\.0\.1/.test(env.DATABASE_URL) ? false : { rejectUnauthorized: true },
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    // statement_timeout não entra aqui: vai como parâmetro de abertura e o pooler do Neon pode recusar a conexão
    query_timeout: tempo,
    keepAlive: true,
  });
  pool.on('error', (err) => console.error('❌ Erro inesperado no pool do Postgres:', err.message));

  /** Anota se o banco respondeu ou caiu (é o que dispara o aviso por e-mail quando ele fica fora muito tempo). */
  async function acompanhar(promessa) {
    try {
      const r = await promessa;
      estado.registrarSucesso();
      return r;
    } catch (err) {
      if (erroDeConexao(err)) estado.registrarFalha(err);
      throw err;
    }
  }

  async function transaction(fn) {
    const client = await pool.connect();
    // Fora do pool ninguém escuta o erro da conexão: sem este ouvinte, a queda no meio da transação derruba a API
    let quebrou;
    const aoCair = (err) => { quebrou = err; };
    client.on('error', aoCair);
    try {
      await client.query('BEGIN');
      const result = await fn({ query: (t, p) => client.query(t, p) });
      await client.query('COMMIT');
      return result;
    } catch (err) {
      // Conexão ruim: fechar já desfaz a transação (o ROLLBACK só esperaria mais um tempo esgotar)
      if (erroDeConexao(err)) quebrou = err;
      if (!quebrou) await client.query('ROLLBACK').catch((e) => { quebrou = e; });
      throw err;
    } finally {
      client.removeListener('error', aoCair);
      client.release(quebrou);   // com erro, o pool descarta esta conexão em vez de reaproveitar
    }
  }

  return {
    query: (text, params) => acompanhar(pool.query(text, params)),
    exec: (text) => acompanhar(pool.query(text)),
    transaction: (fn) => acompanhar(transaction(fn)),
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
  erroDeConexao,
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
  /** Conexão só para as migrations: uma, com prazo maior por consulta, fechada no fim. */
  async paraMigration(fn) {
    if (injetado) return fn(driver);
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL não definida. Veja backend/.env.example.');
    const d = createPgDriver({ max: 1, tempo: TEMPO_MIGRATION });
    try {
      return await fn(d);
    } finally {
      d.end().catch(() => {});
    }
  },
  /** Usado pelos testes para injetar outro driver com a mesma interface. */
  useDriver(d) { driver = d; injetado = true; },
};
