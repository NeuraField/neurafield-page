/**
 * IP de quem fez o pedido, para os limites de tentativas e para a "atividade recente" da conta.
 *
 * No Render o pedido passa pela Cloudflare antes de chegar aqui: sem isto, `req.ip` seria o endereço dela, igual para
 * muita gente, e uma pessoa errando a senha travaria o login de todas. A Cloudflare escreve o cf-connecting-ip por cima
 * do que o cliente mandar. Fora do Render o cabeçalho poderia ser inventado, então não vale.
 */
const { isIP } = require('net');

module.exports = (req, res, next) => {
  const ip = req.headers['cf-connecting-ip'];
  if (process.env.RENDER && isIP(ip || '')) Object.defineProperty(req, 'ip', { value: ip, configurable: true });
  next();
};
