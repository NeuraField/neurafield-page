/**
 * Tokens de sessão (JWT).
 *   sessão:  { id, v, ini }   v = users.sessao_versao ("sair de todos os dispositivos" aumenta e invalida os antigos)
 *                             ini = quando a pessoa entrou de verdade (com senha ou passkey)
 *   etapa 2: { id, etapa }    vale 5 minutos e só serve para mandar o código do 2FA
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const DIA = 24 * 60 * 60;
/** Quem usa o site sempre não digita a senha toda semana, mas uma sessão também não vive para sempre. */
const SESSAO_MAXIMA_DIAS = 60;
const agora = () => Math.floor(Date.now() / 1000);

exports.gerar = (user, { inicio = agora() } = {}) =>
  jwt.sign({ id: user.id, v: user.sessao_versao ?? 0, ini: inicio }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES });

/** Token novo para quem está usando o site, ou null se ainda não precisa (no máximo um por dia) ou se já deu o prazo. */
exports.renovar = (payload, user) => {
  const inicio = payload.ini || payload.iat;
  if (agora() - payload.iat < DIA || agora() - inicio > SESSAO_MAXIMA_DIAS * DIA) return null;
  return exports.gerar(user, { inicio });
};
exports.gerarEtapa2fa = (user) => jwt.sign({ id: user.id, etapa: '2fa' }, env.JWT_SECRET, { expiresIn: '5m' });
exports.verificar = (token) => jwt.verify(token, env.JWT_SECRET);
