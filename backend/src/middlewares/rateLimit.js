/** Limites de requisição para proteger login e cadastro contra força bruta. */
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

const base = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
};

exports.auth = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { erro: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' },
});

exports.api = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 300,
  message: { erro: 'Muitas requisições. Tente novamente em instantes.' },
});

/** /health/banco: limite único para todo mundo, porque cada consulta acorda o banco. */
exports.diagnostico = rateLimit({
  ...base,
  windowMs: 10 * 60 * 1000,
  limit: 10,
  keyGenerator: () => 'banco',
  message: { erro: 'Diagnóstico usado demais. Aguarde alguns minutos.' },
});
