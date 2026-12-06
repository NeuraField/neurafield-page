/** Login, cadastro e recuperação de senha (migrados do server.js original). */
const User = require('../models/User');
const tokenService = require('../services/token.service');
const emailService = require('../services/email.service');
const AppError = require('../utils/AppError');

exports.cadastro = async (req, res) => {
  const { nome, email, senha } = req.body;
  if (await User.findOne({ email })) throw new AppError('Email já cadastrado', 409);
  const usuario = await User.create({ nome, email, senha });
  res.status(201).json({ mensagem: 'Conta criada com sucesso', token: tokenService.gerar(usuario._id), usuario: usuario.toPublic() });
};

exports.login = async (req, res) => {
  const { email, senha } = req.body;
  const usuario = await User.findOne({ email }).select('+senha');
  if (!usuario || !(await usuario.verificarSenha(senha))) throw new AppError('Credenciais inválidas', 401);
  if (!usuario.ativo) throw new AppError('Conta desativada. Entre em contato com o suporte.', 403);
  // TODO: se usuario.twoFactor.ativo, devolver { precisa2fa: true } e validar o código TOTP
  res.json({ mensagem: 'Login realizado com sucesso', token: tokenService.gerar(usuario._id), usuario: usuario.toPublic() });
};

exports.recuperarSenha = async (req, res) => {
  if (!req.body.email) throw new AppError('Email é obrigatório');
  await emailService.enviarRecuperacaoSenha(req.body.email);
  // Sempre a mesma resposta, para não revelar se o e-mail existe
  res.json({ mensagem: 'Se o email existir, enviaremos as instruções de recuperação.' });
};
