/**
 * Confere se um e-mail é "de verdade" antes de criar a conta:
 *   1. formato válido;
 *   2. domínio não é de e-mail descartável (temporário);
 *   3. o domínio existe e tem servidor de e-mail (registro MX no DNS).
 *
 * Isso NÃO prova que a caixa de entrada existe (só o e-mail de confirmação prova),
 * mas barra digitação errada (gmial.com), domínios inventados e e-mails temporários.
 */
const dns = require('dns').promises;
const env = require('../config/env');

const FORMATO = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

// Principais provedores de e-mail temporário. Adicione mais se precisar.
const DESCARTAVEIS = new Set([
  'mailinator.com', '10minutemail.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'yopmail.com', 'yopmail.net', 'trashmail.com',
  'getnada.com', 'nada.email', 'dispostable.com', 'maildrop.cc', 'mintemail.com', 'throwawaymail.com',
  'fakeinbox.com', 'mohmal.com', 'emailondeck.com', 'tempail.com', 'moakt.com', 'burnermail.io',
  'mailnesia.com', 'spamgourmet.com', 'mytemp.email', 'tempr.email', 'discard.email', 'linshiyouxiang.net',
]);

// Erros comuns de digitação nos provedores mais usados no Brasil
const SUGESTOES = {
  'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com',
  'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yahoo.con': 'yahoo.com',
  'yaho.com': 'yahoo.com', 'icloud.con': 'icloud.com', 'bol.con.br': 'bol.com.br', 'uol.con.br': 'uol.com.br',
};

// Cache simples para não consultar o DNS toda hora (1 dia)
const cache = new Map();
const TTL = 24 * 60 * 60 * 1000;

// Se o DNS do servidor falhar, tenta de novo pelos DNS públicos da Cloudflare e do Google
const publico = new dns.Resolver({ timeout: 3000, tries: 1 });
publico.setServers(['1.1.1.1', '8.8.8.8']);

// Respostas definitivas: o domínio não existe ou não tem servidor de e-mail
const NAO_EXISTE = ['ENOTFOUND', 'ENODATA', 'ENOTIMP', 'EREFUSED'];

async function consultarMx(dominio) {
  try {
    return await withTimeout(dns.resolveMx(dominio), 4000);
  } catch (err) {
    if (NAO_EXISTE.includes(err.code)) throw err;
    return withTimeout(publico.resolveMx(dominio), 4000);
  }
}

async function dominioRecebeEmail(dominio) {
  const hit = cache.get(dominio);
  if (hit && hit.expira > Date.now()) return hit.ok;

  let ok;
  try {
    const mx = await consultarMx(dominio);
    // MX "nulo" (RFC 7505, exchange vazio ou ".") = o domínio declara que NÃO recebe e-mails
    ok = mx.some((r) => r.exchange && r.exchange !== '.');
  } catch (err) {
    if (NAO_EXISTE.includes(err.code)) ok = false;
    // Sem resposta de nenhum DNS (rede fora do ar): não bloqueia o cadastro
    else return true;
  }
  cache.set(dominio, { ok, expira: Date.now() + TTL });
  return ok;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms)),
  ]);
}

/**
 * @returns {Promise<{ ok: true, email: string } | { ok: false, motivo: string }>}
 */
async function validarEmail(emailBruto) {
  const email = String(emailBruto || '').trim().toLowerCase();
  if (email.length > 254 || !FORMATO.test(email)) return { ok: false, motivo: 'E-mail inválido.' };

  const dominio = email.split('@')[1];
  if (SUGESTOES[dominio]) return { ok: false, motivo: `Você quis dizer ${email.split('@')[0]}@${SUGESTOES[dominio]}?` };
  if (DESCARTAVEIS.has(dominio)) return { ok: false, motivo: 'E-mails temporários não são aceitos. Use seu e-mail pessoal ou da empresa.' };

  if (env.EMAIL_CHECK_MX && !(await dominioRecebeEmail(dominio))) {
    return { ok: false, motivo: `O domínio "${dominio}" não existe ou não recebe e-mails.` };
  }
  return { ok: true, email };
}

module.exports = { validarEmail, _cache: cache };
