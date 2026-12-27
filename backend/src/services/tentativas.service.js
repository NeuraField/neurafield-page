/**
 * Limite de tentativas por conta, além do limite por IP (rateLimit.js), que não segura quem troca de IP.
 *
 * Ninguém consegue trancar a conta de outra pessoa: o bloqueio dura no máximo 15 minutos, e o aparelho que já entrou
 * na conta (mesmo IP nos últimos 60 dias) só é barrado pelos próprios erros, nunca pelos de um estranho.
 */
const crypto = require('crypto');
const db = require('../db');
const AppError = require('../utils/AppError');

const MENSAGEM = 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.';

/** Vale também para e-mail sem conta: assim o bloqueio não revela quais e-mails existem. */
exports.chaveDoEmail = (email) => `senha:${crypto.createHash('sha256').update(String(email).toLowerCase()).digest('hex')}`;

async function ipConhecido(userId, ip) {
  if (!userId || !ip) return false;
  const { rows } = await db.query(
    `SELECT 1 FROM security_events WHERE user_id = $1 AND ip = $2 AND tipo LIKE 'login%'
       AND created_at > now() - interval '60 days' LIMIT 1`, [userId, ip]);
  return rows.length > 0;
}

/** Lança 429 se a chave já errou demais. `porIp` vale para o mesmo aparelho; `total`, para a soma de todos. */
exports.conferir = async (chave, ip, { porIp, total, userId = null }) => {
  const { rows: [n] } = await db.query(
    `SELECT count(*)::int AS total, count(*) FILTER (WHERE ip = $2::text)::int AS deste_ip FROM tentativas_acesso
     WHERE chave = $1 AND created_at > now() - interval '15 minutes'`, [chave, ip || null]);
  if (n.deste_ip >= porIp || (n.total >= total && !(await ipConhecido(userId, ip)))) throw new AppError(MENSAGEM, 429);
};

/** Anota um erro e devolve quantos já foram nos últimos 15 minutos. */
exports.registrar = async (chave, ip) => (await db.query(
  `WITH novo AS (INSERT INTO tentativas_acesso (chave, ip) VALUES ($1, $2))
   SELECT 1 + count(*)::int AS total FROM tentativas_acesso
   WHERE chave = $1 AND created_at > now() - interval '15 minutes'`, [chave, ip || null])).rows[0].total;

/** Acertou: esquece os erros (só os deste IP, se informado). */
exports.esquecer = (chave, ip = null) =>
  db.query('DELETE FROM tentativas_acesso WHERE chave = $1 AND ($2::text IS NULL OR ip = $2::text)', [chave, ip]);

exports.limpar = () => db.query("DELETE FROM tentativas_acesso WHERE created_at < now() - interval '1 day'");
