/**
 * Envio de e-mails transacionais.
 * TODO: integrar um provedor (Resend, Brevo, SendGrid, Amazon SES...).
 * Enquanto isso, em desenvolvimento os links aparecem no terminal do backend.
 */
const env = require('../config/env');

function registrar(assunto, para, extra = '') {
  if (env.NODE_ENV === 'test') return;
  console.log(`📧 [email] ${assunto} → ${para}${extra && !env.isProd ? `\n   ${extra}` : ''}`);
}

exports.enviarBoasVindas = async (user) => registrar('Boas-vindas', user.email);

exports.enviarRecuperacaoSenha = async (user, link) => registrar('Recuperação de senha', user.email, link);
