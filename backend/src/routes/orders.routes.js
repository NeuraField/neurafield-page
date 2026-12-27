/** Pedidos do usuário logado. O webhook do Mercado Pago fica em payments.routes.js. */
const router = require('express').Router();
const { z } = require('zod');
const c = require('../controllers/orders.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const { autenticar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

// 'automatica' = assinatura no cartão; 'avulsa' = paga só este período (Pix, boleto ou cartão), sem renovar
const checkout = s.checkout.extend({ renovacao: z.enum(['automatica', 'avulsa']).default('automatica') });
const desistencia = z.object({ motivo: z.string().trim().max(500, 'Escreva no máximo 500 letras').optional() });

router.use(autenticar);
router.get('/', a(c.listar));
router.post('/checkout', validar(checkout), a(c.checkout));
router.post('/previa', validar(checkout), a(c.previa));
router.get('/desconto', a(c.desconto));
router.get('/assinaturas', a(c.assinaturas));
router.post('/assinaturas/:id/cancelar', validar(s.uuidParam, 'params'), a(c.cancelarAssinatura));
router.get('/:id', validar(s.uuidParam, 'params'), a(c.detalhe));
router.post('/:id/pagar', validar(s.uuidParam, 'params'), validar(s.pagamento), a(c.pagar));
router.post('/:id/desistir', validar(s.uuidParam, 'params'), validar(desistencia), a(c.desistir));
router.post('/:id/simular', validar(s.uuidParam, 'params'), a(c.simular));

module.exports = router;
