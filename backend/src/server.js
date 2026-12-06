/**
 * ═══════════════════════════════════════════════════════════
 *  NeuraField — Server
 *  Ponto de entrada: conecta no banco e sobe o servidor.
 * ═══════════════════════════════════════════════════════════
 */
const env = require('./config/env');
const app = require('./app');
const { connectDatabase } = require('./config/database');

connectDatabase()
  .then(() => app.listen(env.PORT, () => {
    console.log(`\n⬡  NeuraField API rodando na porta ${env.PORT}`);
    console.log(`🌐  http://localhost:${env.PORT}/health\n`);
  }))
  .catch((err) => { console.error('❌ Erro ao conectar MongoDB:', err.message); process.exit(1); });
