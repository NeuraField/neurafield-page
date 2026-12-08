/**
 * Tokens de sessão (JWT).
 *   sessão:  { id, v }        v = users.sessao_versao ("sair de todos os dispositivos" aumenta e invalida os antigos)
 *   etapa 2: { id, etapa }    vale 5 minutos e só serve para mandar o código do 2FA
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');

exports.gerar = (user) => jwt.sign({ id: user.id, v: user.sessao_versao ?? 0 }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES });
exports.gerarEtapa2fa = (user) => jwt.sign({ id: user.id, etapa: '2fa' }, env.JWT_SECRET, { expiresIn: '5m' });
exports.verificar = (token) => jwt.verify(token, env.JWT_SECRET);
