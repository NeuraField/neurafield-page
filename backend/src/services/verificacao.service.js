/**
 * Confirmação de e-mail. O cadastro (e a troca de e-mail) manda um link com um token aleatório;
 * no banco fica só o sha256 dele, junto com o e-mail para o qual foi enviado. O link vale 24 horas.
 */
const crypto = require('crypto');
const db = require('../db');
const env = require('../config/env');
const emailService = require('./email.service');

const VALIDADE_HORAS = 24;
/** Intervalo mínimo entre dois envios para a mesma conta (contra abuso do botão "reenviar"). */
const INTERVALO_SEGUNDOS = 60;

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** Cria um token novo para o e-mail atual da conta e devolve o token em texto (só existe na memória). */
async function criarToken(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.query(
    `INSERT INTO email_verificacoes (user_id, email, token_hash, expira_em)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4))`,
    [user.id, user.email, sha256(token), VALIDADE_HORAS]);
  return token;
}
exports.criarToken = criarToken;

/** Segundos que faltam para poder reenviar (0 = pode). */
exports.esperaParaReenviar = async (userId) => {
  const { rows } = await db.query(
    `SELECT GREATEST(0, $2 - EXTRACT(EPOCH FROM now() - created_at))::int AS falta
     FROM email_verificacoes WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId, INTERVALO_SEGUNDOS]);
  return rows[0]?.falta || 0;
};

/** Gera o token e manda o e-mail. `boasVindas` muda o texto para o primeiro e-mail do cadastro. */
exports.enviar = async (user, { boasVindas = false } = {}) => {
  const token = await criarToken(user);
  const link = `${env.FRONTEND_URL}/verificar-email?token=${token}`;
  await emailService.enviarConfirmacaoEmail(user, link, { boasVindas });
};

/**
 * Confirma o e-mail do token. Só vale se o token não expirou, não foi usado e ainda é o e-mail atual da conta.
 * Devolve o id do usuário confirmado, ou null.
 */
exports.confirmar = async (token) => db.transaction(async (tx) => {
  const { rows } = await tx.query(
    `UPDATE email_verificacoes SET usado_em = now()
     WHERE token_hash = $1 AND usado_em IS NULL AND expira_em > now() RETURNING user_id, email`, [sha256(token)]);
  if (!rows[0]) return null;
  const { rows: ok } = await tx.query(
    'UPDATE users SET email_verificado = true WHERE id = $1 AND email = $2 RETURNING id', [rows[0].user_id, rows[0].email]);
  return ok[0]?.id || null;
});
