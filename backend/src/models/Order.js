/** Pedido/compra. Ao ser pago, adiciona o produto ao usuário (libera o NeuraManager). */
const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  itens:   [{ produto: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, quantidade: { type: Number, default: 1 } }],
  plano:   { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
  total:   { type: Number, required: true },
  status:  { type: String, enum: ['pendente', 'pago', 'cancelado', 'reembolsado'], default: 'pendente' },
  gateway: { type: String },   // TODO: Mercado Pago / Stripe / etc.
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);
