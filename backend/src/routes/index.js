/** Mapa de rotas da API. Veja docs/ARQUITETURA.md. */
const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const limite = require('../middlewares/rateLimit');
const a = require('../utils/asyncHandler');

router.use('/auth', require('./auth.routes'));
// Compatibilidade com o frontend antigo (legacy/)
router.post('/recuperar-senha', limite.auth, validar(s.recuperarSenha), a(authController.recuperarSenha));

router.use('/usuarios', require('./user.routes'));
router.use('/pedidos', require('./orders.routes'));
router.use('/pagamentos', require('./payments.routes'));
router.use('/manager', require('./manager.routes'));
router.use('/seguranca', require('./security.routes'));
router.use('/api-keys', require('./apiKeys.routes'));
router.use('/plugins', require('./plugins.routes'));
router.use('/neuraflow', require('./neuraflow.routes'));
router.use('/', require('./catalog.routes'));

module.exports = router;
