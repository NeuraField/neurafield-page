/** Notificações do Mercado Pago (sem login — a autenticidade é conferida pela assinatura). */
const router = require('express').Router();
const c = require('../controllers/orders.controller');
const a = require('../utils/asyncHandler');

router.post('/webhook', a(c.webhook));
router.get('/config', c.config);

module.exports = router;
