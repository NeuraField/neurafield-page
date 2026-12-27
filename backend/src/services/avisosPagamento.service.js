/**
 * Avisos de pagamento por e-mail: um por fato. O Mercado Pago manda o mesmo aviso várias vezes, então cada fato tem
 * uma chave em `avisos_enviados`. Nada aqui lança erro: e-mail que falha nunca derruba o pagamento.
 */
const db = require('../db');
const env = require('../config/env');
const email = require('./email.service');

/** Roda `enviar` só na primeira vez que a chave aparece. Se o e-mail não sair, libera a chave para tentar de novo. */
async function umaVez(chave, enviar) {
  let nova = false;
  try {
    nova = (await db.query('INSERT INTO avisos_enviados (chave) VALUES ($1) ON CONFLICT DO NOTHING', [chave])).rowCount > 0;
    if (!nova || await enviar() !== false) return nova;
  } catch (err) {
    console.error(`📧 [email] aviso ${chave}: ${err.message}`);
  }
  if (nova) await db.query('DELETE FROM avisos_enviados WHERE chave = $1', [chave]).catch(() => {});
  return false;
}

/** E-mail para o cliente. Conta excluída (anonimizada) não recebe nada. */
const paraCliente = (chave, userId, enviar) => umaVez(chave, async () => {
  const { rows: [u] } = await db.query('SELECT id, nome, email FROM users WHERE id = $1 AND ativo', [userId]);
  return u ? enviar(u) : true;
});

/** Algo com dinheiro que uma pessoa precisa olhar: vai para ADMIN_EMAILS e para o log. */
const alertarEquipe = (chave, titulo, texto) => umaVez(chave, async () => {
  console.error(`❌ Pagamentos: ${titulo}. ${texto}`);
  const enviados = await Promise.all(env.ADMIN_EMAILS.map((para) => email.enviarAlertaPagamento(para, { titulo, texto })));
  return !enviados.includes(false);
});

module.exports = { umaVez, paraCliente, alertarEquipe, email };
