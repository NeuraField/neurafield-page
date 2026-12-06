/** NeuraManager — só para quem comprou um produto ou plano. */
const router = require('express').Router();
const c = require('../controllers/manager.controller');
const { autenticar, exigirProduto } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');
const todo = require('../utils/notImplemented');

router.use(autenticar, exigirProduto);
router.get('/resumo', a(c.resumo));
router.patch('/produtos/:slug/config', todo('Configuração de produto'));

module.exports = router;
