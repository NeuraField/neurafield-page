/**
 * Confirmação de e-mail. O cadastro (e a troca de e-mail) manda um link com um token aleatório;
 * no banco fica só o sha256 dele, junto com o e-mail para o qual foi enviado. O link vale 24 horas.
 */
const crypto = require('crypto');
const db = require('../db');
const env = require('../config/env');
const emailService = require('./email.service');
const contadores = require('./contadores.service');
const AppError = require('../utils/AppError');

const VALIDADE_HORAS = 24;
/** Intervalo mínimo entre dois envios para a mesma conta (contra abuso do botão "reenviar"). */
const INTERVALO_SEGUNDOS = 60;
/** O link vai para o endereço que a pessoa digitou: sem este teto, daria para encher a caixa de outra pessoa. */
const LINKS_POR_DIA = 5;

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
async function esperaParaReenviar(userId) {
  const { rows } = await db.query(
    `SELECT GREATEST(0, $2 - EXTRACT(EPOCH FROM now() - created_at))::int AS falta
     FROM email_verificacoes WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId, INTERVALO_SEGUNDOS]);
  return rows[0]?.falta || 0;
}

/** Chame antes de mandar outro link (reenvio ou troca de e-mail). Lança 429 se a conta já pediu demais. */
exports.conferirEnvio = async (userId) => {
  const falta = await esperaParaReenviar(userId);
  if (falta > 0) throw new AppError(`Acabamos de enviar um link. Espere ${falta} segundos e tente de novo.`, 429);
  if (await contadores.contar(`confirmacao:${userId}`) > LINKS_POR_DIA) {
    throw new AppError('Já mandamos vários links hoje. Procure na caixa de spam ou tente amanhã.', 429);
  }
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
 *
 * E-mail de dono ou da NF libera o painel e os produtos: esse só confirma com a própria conta aberta. Senão, um estranho
 * se cadastraria com o e-mail do dono e esperaria ele clicar no link.
 */
exports.confirmar = async (token, logadoId = null) => db.transaction(async (tx) => {
  const { rows } = await tx.query(
    `UPDATE email_verificacoes SET usado_em = now()
     WHERE token_hash = $1 AND usado_em IS NULL AND expira_em > now() RETURNING user_id, email`, [sha256(token)]);
  if (!rows[0]) return null;
  if ([...env.ADMIN_EMAILS, ...env.OWNER_EMAILS].includes(rows[0].email.toLowerCase()) && logadoId !== rows[0].user_id) {
    throw new AppError('Entre na sua conta e abra este link de novo para confirmar.', 403, 'login');
  }
  const { rows: ok } = await tx.query(
    'UPDATE users SET email_verificado = true WHERE id = $1 AND email = $2 RETURNING id', [rows[0].user_id, rows[0].email]);
  return ok[0]?.id || null;
});
