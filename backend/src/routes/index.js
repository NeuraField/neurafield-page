/**
 * Mapa de rotas da API.
 * As rotas de auth continuam na raiz (/auth/...) para o frontend atual seguir funcionando.
 */
const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const a = require('../utils/asyncHandler');

router.use('/auth', require('./auth.routes'));
router.post('/recuperar-senha', a(authController.recuperarSenha));   // compatibilidade com o front antigo
router.use('/usuarios', require('./user.routes'));
router.use('/seguranca', require('./security.routes'));
router.use('/api-keys', require('./apiKeys.routes'));
router.use('/plugins', require('./plugins.routes'));
router.use('/pedidos', require('./orders.routes'));
router.use('/manager', require('./manager.routes'));
router.use('/', require('./catalog.routes'));

module.exports = router;
