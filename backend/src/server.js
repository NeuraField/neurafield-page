/**
 * ═══════════════════════════════════════════════════════════
 *  NeuraField — Server
 *  Aplica as migrations pendentes, confere o banco e sobe a API.
 * ═══════════════════════════════════════════════════════════
 */
const env = require('./config/env');
const app = require('./app');
const db = require('./db');
const { migrate } = require('./db/migrate');

async function start() {
  await migrate();
  const server = app.listen(env.PORT, () => {
    console.log(`\n⬡  NeuraField API rodando na porta ${env.PORT}`);
    console.log(`🌐  http://localhost:${env.PORT}/health\n`);
  });
  if (env.TAREFAS) require('./jobs/tarefas').iniciar();

  const desligar = (sinal) => {
    console.log(`\n${sinal} recebido — encerrando...`);
    server.close(() => db.close().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', desligar);
  process.on('SIGINT', desligar);
}

start().catch(async (err) => {
  console.error('❌ Não foi possível iniciar a API:', err.message);
  await db.close().catch(() => {});
  process.exit(1);
});
