/**
 * Prepara o banco com a porta já aberta: aplica as migrations e, se o banco não responder, continua tentando em
 * segundo plano (a API fica no ar respondendo "voltamos em instantes" em vez de deixar o cliente esperando sem fim).
 *
 * Só erro de CONEXÃO tenta de novo. Erro de SQL numa migration sobe para o server.js, que encerra o processo: assim o
 * Render não troca a versão que funciona por uma quebrada.
 */
const db = require('./index');
const estado = require('./estado');
const { migrate } = require('./migrate');

const ESPERAS = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000];

async function prepararBanco({ migrar = migrate, esperas = ESPERAS } = {}) {
  for (let i = 0; ; i += 1) {
    try {
      await migrar();
      return;
    } catch (err) {
      if (!db.erroDeConexao(err)) throw err;
      estado.tentou = true;
      const espera = esperas[Math.min(i, esperas.length - 1)];
      console.error(`❌ Banco não respondeu (${err.code || 'sem código'}: ${err.message}). Nova tentativa em ${espera / 1000}s.`);
      await new Promise((r) => { setTimeout(r, espera); });
    }
  }
}

module.exports = { prepararBanco };
