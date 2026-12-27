/**
 * Teste grátis e desconto da primeira compra: uma vez por pessoa, mesmo que ela exclua a conta e crie outra.
 * Guarda só um HMAC do e-mail (a migration 013 explica o porquê e a LGPD), nunca o e-mail.
 */
const crypto = require('crypto');
const db = require('../db');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/** "Ana.Silva+promo@Gmail.com" e "anasilva@gmail.com" são a mesma caixa de entrada. */
function normalizar(email) {
  const [conta, dominio = ''] = String(email).trim().toLowerCase().split('@');
  const semTag = conta.split('+')[0];
  return ['gmail.com', 'googlemail.com'].includes(dominio)
    ? `${semTag.replaceAll('.', '')}@gmail.com` : `${semTag}@${dominio}`;
}

const hash = (email) => crypto.createHmac('sha256', `${env.CHAVE_CIFRA || env.JWT_SECRET}:beneficios`)
  .update(normalizar(email)).digest('hex');

/** @param {'teste' | 'desconto'} tipo */
const registrar = (email, tipo, q = db) => q.query(
  'INSERT INTO beneficios_usados (hash, tipo) VALUES ($1, $2) ON CONFLICT DO NOTHING', [hash(email), tipo]);

/** Este e-mail já usou algum destes benefícios (nesta conta ou em outra que foi excluída)? */
const usado = async (email, tipos, q = db) => (await q.query(
  'SELECT 1 FROM beneficios_usados WHERE hash = $1 AND tipo = ANY($2::text[]) LIMIT 1', [hash(email), tipos])).rows.length > 0;

/**
 * Antes de POST /usuarios/teste-gratis: recusa quem já testou ou já comprou com este e-mail em outra conta, e
 * registra o uso quando o teste começa de verdade (201).
 */
async function umTestePorPessoa(req, res, next) {
  const { id, email, email_verificado: confirmado, teste_usado_em: usadoAqui } = req.user;
  if (!confirmado) return next();   // a rota pede para confirmar o e-mail; aqui não contamos nada sobre um e-mail alheio
  if (!usadoAqui && await usado(email, ['teste', 'desconto'])) {
    // Marca na conta nova também: o site para de oferecer o teste
    await db.query('UPDATE users SET teste_usado_em = now() WHERE id = $1', [id]);
    throw new AppError('Este e-mail já usou o teste grátis ou já foi cliente. Escolha um plano para continuar.', 409);
  }
  res.on('finish', () => {
    if (res.statusCode === 201) registrar(email, 'teste').catch((err) => console.error('Teste grátis: hash não gravado:', err.message));
  });
  next();
}

module.exports = { normalizar, registrar, usado, umTestePorPessoa };
