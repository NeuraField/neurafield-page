/** Sino do site: avisos do cliente logado. */
const router = require('express').Router();
const notificacoes = require('../services/notificacoes.service');
const { autenticar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.use(autenticar);
router.get('/', a(async (req, res) => { res.json(await notificacoes.listar(req.user.id)); }));
router.post('/lidas', a(async (req, res) => {
  await notificacoes.marcarLidas(req.user.id);
  res.json({ ok: true });
}));

module.exports = router;
