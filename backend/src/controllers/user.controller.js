/** Perfil, dados pessoais e preferências do usuário logado. */
const User = require('../models/User');
const AppError = require('../utils/AppError');

exports.perfil = async (req, res) => {
  const usuario = await User.findById(req.userId);
  if (!usuario) throw new AppError('Usuário não encontrado', 404);
  res.json({ usuario: usuario.toPublic() });
};

exports.atualizarPerfil = async (req, res) => {
  const { nome, email } = req.body;   // só campos permitidos
  const usuario = await User.findByIdAndUpdate(req.userId, { nome, email }, { new: true, runValidators: true });
  res.json({ usuario: usuario.toPublic() });
};

exports.trocarSenha = async (req, res) => {
  const { atual, nova } = req.body;
  const usuario = await User.findById(req.userId).select('+senha');
  if (!(await usuario.verificarSenha(atual || ''))) throw new AppError('Senha atual incorreta', 401);
  usuario.senha = nova;
  await usuario.save();
  res.json({ mensagem: 'Senha atualizada' });
};

exports.salvarPreferencias = async (req, res) => {
  const usuario = await User.findById(req.userId);
  usuario.preferencias = { ...usuario.preferencias.toObject(), ...req.body };
  await usuario.save();
  res.json({ preferencias: usuario.preferencias });
};

exports.listar = async (req, res) => {
  const usuarios = await User.find({ ativo: true });
  res.json({ total: usuarios.length, usuarios: usuarios.map((u) => u.toPublic()) });
};
