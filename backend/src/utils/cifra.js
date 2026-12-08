/**
 * Cifra AES-256-GCM para segredos guardados no banco (ex.: segredo do 2FA).
 * Chave: CHAVE_CIFRA do .env (32+ caracteres). Sem ela, deriva do JWT_SECRET (só fora de produção).
 */
const crypto = require('crypto');
const env = require('../config/env');

function chave() {
  return crypto.createHash('sha256').update(`${env.CHAVE_CIFRA || env.JWT_SECRET}:neurafield-cifra`).digest();
}

exports.cifrar = (texto) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave(), iv);
  const dados = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), dados.toString('base64url')].join('.');
};

exports.decifrar = (pacote) => {
  const [v, iv, tag, dados] = String(pacote).split('.');
  if (v !== 'v1') throw new Error('Formato de cifra desconhecido');
  const d = crypto.createDecipheriv('aes-256-gcm', chave(), Buffer.from(iv, 'base64url'));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(dados, 'base64url')), d.final()]).toString('utf8');
};
