/** Perfil, senha e preferências do usuário logado. */
const bcrypt = require('bcryptjs');
const users = require('../repositories/users.repo');
const { validarEmail } = require('../services/emailDomain.service');
const { BCRYPT_ROUNDS } = require('./auth.controller');
const AppError = require('../utils/AppError');

const publico = async (u) => users.toPublic(u, await users.productSlugs(u.id));

exports.perfil = async (req, res) => {
  res.json({ usuario: await publico(req.user) });
};

exports.atualizarPerfil = async (req, res) => {
  let { email } = req.body;
  if (email && email !== req.user.email) {
    const v = await validarEmail(email);
    if (!v.ok) throw new AppError(v.motivo, 422);
    if (await users.findByEmail(v.email)) throw new AppError('Este e-mail já está em uso.', 409);
    email = v.email;
  }
  const atualizado = await users.updateProfile(req.user.id, { nome: req.body.nome, email });
  res.json({ usuario: await publico(atualizado) });
};

exports.trocarSenha = async (req, res) => {
  const hash = await users.findSenhaHash(req.user.id);
  if (!(await bcrypt.compare(req.body.atual, hash))) throw new AppError('Senha atual incorreta.', 401);
  await users.updatePassword(req.user.id, await bcrypt.hash(req.body.nova, BCRYPT_ROUNDS));
  res.json({ mensagem: 'Senha atualizada.' });
};

exports.salvarPreferencias = async (req, res) => {
  res.json({ preferencias: await users.mergePreferences(req.user.id, req.body) });
};

exports.listar = async (req, res) => {
  const lista = await users.listActive();
  res.json({ total: lista.length, usuarios: lista.map((u) => users.toPublic(u)) });
};
