/**
 * Verificação em duas etapas (TOTP, RFC 6238): o mesmo padrão do Google Authenticator, Authy, 1Password etc.
 * Código de 6 dígitos que muda a cada 30 s. Aceitamos o código anterior e o próximo (relógio fora de hora).
 */
const crypto = require('crypto');

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(buf) {
  let bits = 0; let valor = 0; let saida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte; bits += 8;
    while (bits >= 5) { saida += ALFABETO[(valor >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) saida += ALFABETO[(valor << (5 - bits)) & 31];
  return saida;
}

function deBase32(texto) {
  const limpo = texto.replace(/=+$/, '').toUpperCase();
  let bits = 0; let valor = 0; const bytes = [];
  for (const ch of limpo) {
    const i = ALFABETO.indexOf(ch);
    if (i < 0) continue;
    valor = (valor << 5) | i; bits += 5;
    if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}

exports.novoSegredo = () => base32(crypto.randomBytes(20));

function codigo(segredo, passo) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = crypto.createHmac('sha1', deBase32(segredo)).update(contador).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}
exports.codigo = codigo;

/** Confere o código. Devolve o passo usado (para impedir reutilizar o mesmo código) ou null. */
exports.verificar = (segredo, entrada, agora = Date.now()) => {
  const limpo = String(entrada || '').replace(/\D/g, '');
  if (limpo.length !== 6) return null;
  const passo = Math.floor(agora / 30000);
  for (const d of [0, -1, 1]) {
    const esperado = codigo(segredo, passo + d);
    if (crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(limpo))) return passo + d;
  }
  return null;
};

exports.urlApp = (segredo, email, emissor = 'NeuraField') =>
  `otpauth://totp/${encodeURIComponent(`${emissor}:${email}`)}?secret=${segredo}&issuer=${encodeURIComponent(emissor)}&algorithm=SHA1&digits=6&period=30`;
