/** NeuraManager — só para quem comprou um produto ou plano. */
const router = require('express').Router();
const c = require('../controllers/manager.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const { autenticar, exigirProduto } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

const porSlug = validar(s.slugParam, 'params');

router.use(autenticar, exigirProduto);
router.get('/resumo', a(c.resumo));
// Conta gerenciada + personalização, notificações e acessibilidade de cada produto
router.get('/produtos/:slug/config', porSlug, a(c.lerConfig));
router.patch('/produtos/:slug/config', porSlug, validar(s.configProduto), a(c.salvarConfig));

module.exports = router;
