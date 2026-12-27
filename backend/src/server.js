/**
 * ═══════════════════════════════════════════════════════════
 *  NeuraField — Server
 *  Abre a porta primeiro e só depois prepara o banco: com o banco fora, a API responde 503 com uma mensagem
 *  clara em vez de deixar o navegador esperando.
 * ═══════════════════════════════════════════════════════════
 */
const env = require('./config/env');
const app = require('./app');
const db = require('./db');
const { prepararBanco } = require('./db/inicio');

/** Endereço errado aqui bloqueia o site inteiro sem dar erro na API: melhor gritar no log. */
function conferirEnderecos() {
  if (!env.isProd) return;
  if (!env.CORS_ORIGIN.includes('*') && !env.CORS_ORIGIN.includes(new URL(env.FRONTEND_URL).origin)) {
    console.warn(`⚠️  FRONTEND_URL (${env.FRONTEND_URL}) não está em CORS_ORIGIN: o navegador vai bloquear o site.`);
  }
  if (/vercel\.app/.test(env.FRONTEND_URL)) console.warn('⚠️  FRONTEND_URL ainda aponta para a Vercel. O site é https://neurafield.com.br.');
}

async function start() {
  conferirEnderecos();
  const server = app.listen(env.PORT, () => {
    console.log(`\n⬡  NeuraField API rodando na porta ${env.PORT}`);
    console.log(`🌐  http://localhost:${env.PORT}/health\n`);
  });
  const desligar = (sinal) => {
    console.log(`\n${sinal} recebido — encerrando...`);
    server.close(() => db.close().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', desligar);
  process.on('SIGINT', desligar);

  await prepararBanco();
  if (env.TAREFAS) require('./jobs/tarefas').iniciar();
}

start().catch(async (err) => {
  console.error('❌ Não foi possível iniciar a API:', err.message);
  await db.close().catch(() => {});
  process.exit(1);
});
