/** Plano de assinatura. TODO: completar com regras de cobrança. */
const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
  nome:          { type: String, required: true, unique: true },
  descricao:     { type: String },
  precoMensal:   { type: Number, required: true },   // em centavos
  precoAnual:    { type: Number, required: true },
  recursos:      [{ type: String }],
  destaque:      { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Plan', planSchema);
