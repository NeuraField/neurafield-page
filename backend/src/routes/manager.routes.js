/** NeuraManager — só para quem comprou um produto. Reservado. */
const router = require('express').Router();
const { autenticar, exigirProduto } = require('../middlewares/auth');
const todo = require('../utils/notImplemented');

router.use(autenticar, exigirProduto);
router.get('/resumo', todo('NeuraManager'));
router.get('/produtos', todo('NeuraManager'));
router.patch('/produtos/:id/config', todo('NeuraManager'));
router.get('/atividade', todo('NeuraManager'));

module.exports = router;
