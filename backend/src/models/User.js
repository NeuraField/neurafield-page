/**
 * Usuário — mesmo modelo do server.js original, com campos novos
 * para as telas de conta, segurança, acessibilidade e planos.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const preferencesSchema = new mongoose.Schema({
  fontSize:       { type: Number, default: 15 },
  theme:          { type: String, enum: ['dark', 'light', 'contrast'], default: 'dark' },
  accent:         { type: String, default: '#38bdf8' },
  font:           { type: String, enum: ['dm', 'atkinson', 'lexend'], default: 'dm' },
  readAloud:      { type: Boolean, default: false },
  reduceMotion:   { type: Boolean, default: false },
  underlineLinks: { type: Boolean, default: false },
  sounds:         { type: Boolean, default: true },
}, { _id: false });

const userSchema = new mongoose.Schema({
  nome:  { type: String, required: [true, 'Nome é obrigatório'], trim: true, maxlength: [80, 'Nome muito longo'] },
  email: { type: String, required: [true, 'Email é obrigatório'], unique: true, lowercase: true, trim: true,
           match: [/^\S+@\S+\.\S+$/, 'Email inválido'] },
  senha: { type: String, required: [true, 'Senha é obrigatória'], minlength: [8, 'Senha deve ter no mínimo 8 caracteres'], select: false },
  foto:  { type: String },                         // URL da foto de perfil
  role:  { type: String, enum: ['user', 'admin', 'moderator'], default: 'user' },
  ativo: { type: Boolean, default: true },

  // Planos e produtos (NeuraManager é liberado quando produtos.length > 0)
  plano:    { type: String, default: 'Gratuito' },
  produtos: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],

  // Segurança
  twoFactor: {
    ativo:  { type: Boolean, default: false },
    secret: { type: String, select: false },       // TOTP
  },
  // passkeys: [...]                               // TODO: WebAuthn

  preferencias: { type: preferencesSchema, default: () => ({}) },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('senha')) return next();
  this.senha = await bcrypt.hash(this.senha, 12);
  next();
});

userSchema.methods.verificarSenha = function (senhaInformada) {
  return bcrypt.compare(senhaInformada, this.senha);
};

userSchema.methods.toPublic = function () {
  return { id: this._id, nome: this.nome, email: this.email, foto: this.foto, role: this.role,
           plano: this.plano, produtos: this.produtos, preferencias: this.preferencias };
};

module.exports = mongoose.model('User', userSchema);
