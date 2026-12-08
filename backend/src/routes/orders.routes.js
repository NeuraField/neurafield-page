/** Pedidos do usuário logado. O webhook do Mercado Pago fica em payments.routes.js. */
const router = require('express').Router();
const c = require('../controllers/orders.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const { autenticar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.use(autenticar);
router.get('/', a(c.listar));
router.post('/checkout', validar(s.checkout), a(c.checkout));
router.get('/desconto', a(c.desconto));
router.get('/assinaturas', a(c.assinaturas));
router.post('/assinaturas/:id/cancelar', validar(s.uuidParam, 'params'), a(c.cancelarAssinatura));
router.get('/:id', validar(s.uuidParam, 'params'), a(c.detalhe));
router.post('/:id/pagar', validar(s.uuidParam, 'params'), validar(s.pagamento), a(c.pagar));
router.post('/:id/simular', validar(s.uuidParam, 'params'), a(c.simular));

module.exports = router;
