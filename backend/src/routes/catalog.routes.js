/** Catálogo público (NeuraPlace e Planos). Parceiros e colaboradores ainda reservados. */
const router = require('express').Router();
const c = require('../controllers/catalog.controller');
const a = require('../utils/asyncHandler');
const todo = require('../utils/notImplemented');

router.get('/planos', a(c.planos));
router.get('/produtos', a(c.produtos));
router.get('/produtos/:slug', a(c.produto));
router.get('/parceiros', todo('Parceiros'));
router.post('/parceiros/solicitacoes', todo('Parceiros'));
router.get('/colaboradores', todo('Colaboradores'));

module.exports = router;
