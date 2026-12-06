/** Validações simples de entrada. TODO: trocar por zod/joi se a API crescer. */
const AppError = require('../utils/AppError');

exports.cadastro = (req, res, next) => {
  const { nome, email, senha } = req.body;
  if (!nome || !email || !senha) return next(new AppError('Nome, email e senha são obrigatórios'));
  if (senha.length < 8) return next(new AppError('A senha deve ter no mínimo 8 caracteres'));
  next();
};

exports.login = (req, res, next) => {
  if (!req.body.email || !req.body.senha) return next(new AppError('Email e senha são obrigatórios'));
  next();
};
