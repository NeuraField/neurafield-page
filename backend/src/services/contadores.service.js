/** Contadores do dia (horário de Brasília), guardados no banco: reiniciar a API não zera. */
const db = require('../db');

const HOJE = "(now() AT TIME ZONE 'America/Sao_Paulo')::date";

/** Soma 1 e devolve o total de hoje. */
exports.contar = async (nome) => (await db.query(
  `INSERT INTO contadores_diarios (nome, dia, total) VALUES ($1, ${HOJE}, 1)
   ON CONFLICT (nome, dia) DO UPDATE SET total = contadores_diarios.total + 1 RETURNING total`, [nome])).rows[0].total;

/** Roda `fn` no máximo uma vez por dia. Se falhar, o dia fica livre para tentar de novo. */
exports.umaVezPorDia = async (nome, fn) => {
  if (await exports.contar(nome) > 1) return 'já rodou hoje';
  try {
    return await fn();
  } catch (err) {
    await db.query(`DELETE FROM contadores_diarios WHERE nome = $1 AND dia = ${HOJE}`, [nome]);
    throw err;
  }
};

exports.limpar = () => db.query(`DELETE FROM contadores_diarios WHERE dia < ${HOJE} - 7`);
