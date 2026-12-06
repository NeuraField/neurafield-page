/** Compras e checkout — reservado. Pagamento aprovado → adicionar produto em user.produtos. */
const router = require('express').Router();
const { autenticar } = require('../middlewares/auth');
const todo = require('../utils/notImplemented');

router.use(autenticar);
router.get('/', todo('Pedidos'));
router.post('/checkout', todo('Checkout'));
router.post('/webhook', todo('Webhook de pagamento'));   // remover autenticar ao implementar

module.exports = router;
