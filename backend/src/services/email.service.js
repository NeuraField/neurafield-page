/**
 * Envio de e-mails (recuperação de senha, alertas de login...).
 * TODO: integrar Nodemailer, Resend ou SendGrid.
 */
exports.enviarRecuperacaoSenha = async (email) => {
  console.log('📧 [email.service] recuperação de senha para:', email);
};
