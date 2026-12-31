/** Link de indicação e comissão de quem está logado (NeuraPartners e NeuraCollaborators). */
const router = require('express').Router();
const indicacoes = require('../services/indicacoes.service');
const { autenticar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.use(autenticar);
router.get('/', a(async (req, res) => { res.json(await indicacoes.minhas(req.user)); }));
router.post('/', a(async (req, res) => { res.json(await indicacoes.criarLink(req.user)); }));

module.exports = router;
