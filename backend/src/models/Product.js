/** Produto do NeuraPlace. TODO: completar quando o catálogo for definido. */
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  nome:      { type: String, required: true, trim: true },
  descricao: { type: String },
  categoria: { type: String, enum: ['software', 'servico', 'pacote', 'integracao'], required: true },
  preco:     { type: Number, required: true, min: 0 },  // em centavos
  ativo:     { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
