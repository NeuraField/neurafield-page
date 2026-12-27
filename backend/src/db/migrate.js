/**
 * Executa as migrations em src/db/migrations, em ordem alfabética, uma única vez cada.
 * As que já rodaram ficam registradas na tabela schema_migrations.
 *
 *   npm run migrate
 *
 * Para mudar o banco depois, crie um arquivo NOVO (ex.: 003_sessoes.sql). Nunca edite
 * uma migration que já rodou no Neon.
 */
const fs = require('fs');
const path = require('path');
const db = require('./index');
const estado = require('./estado');

const DIR = path.join(__dirname, 'migrations');

const migrate = ({ log = console.log } = {}) => db.paraMigration(async (banco) => {
  await banco.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    nome        text PRIMARY KEY,
    aplicada_em timestamptz NOT NULL DEFAULT now()
  )`);

  const { rows } = await banco.query('SELECT nome FROM schema_migrations');
  const feitas = new Set(rows.map((r) => r.nome));
  const arquivos = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

  let aplicadas = 0;
  for (const nome of arquivos) {
    if (feitas.has(nome)) continue;
    const sql = fs.readFileSync(path.join(DIR, nome), 'utf8');
    await banco.transaction(async (tx) => {
      await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations (nome) VALUES ($1)', [nome]);
    });
    log(`  ✔ ${nome}`);
    aplicadas++;
  }
  log(aplicadas ? `🗄️  ${aplicadas} migration(s) aplicada(s).` : '🗄️  Banco já está atualizado.');
  estado.pronto = true;
  estado.tentou = true;
});

module.exports = { migrate };

if (require.main === module) {
  migrate()
    .then(() => db.close())
    .catch(async (err) => {
      console.error('❌ Falha na migration:', err.message);
      await db.close();
      process.exit(1);
    });
}
