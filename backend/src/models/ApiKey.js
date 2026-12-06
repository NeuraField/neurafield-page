/**
 * API Key — integração com sites permitidos.
 * Guardamos só o HASH da chave; a chave completa é exibida uma única vez.
 */
const mongoose = require('mongoose');

const apiKeySchema = new mongoose.Schema({
  usuario:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  nome:      { type: String, required: true, trim: true, maxlength: 80 },
  prefixo:   { type: String, required: true },        // ex.: nf_live_
  final:     { type: String, required: true },        // últimos 4 caracteres, para exibição
  hash:      { type: String, required: true, select: false },
  dominios:  [{ type: String, trim: true }],          // sites permitidos (origem)
  permissoes:[{ type: String, enum: ['read', 'write', 'admin'] }],
  ultimoUso: { type: Date },
  revogada:  { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('ApiKey', apiKeySchema);
