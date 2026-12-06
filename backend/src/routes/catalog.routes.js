/** Catálogo (NeuraPlace e Planos): leitura pública e edição só para administradores. */
const router = require('express').Router();
const c = require('../controllers/catalog.controller');
const a = require('../utils/asyncHandler');
const todo = require('../utils/notImplemented');
const validar = require('../middlewares/validate');
const s = require('../validators/schemas');
const { autenticar, autorizar } = require('../middlewares/auth');

const admin = [autenticar, autorizar('admin')];
const porSlug = validar(s.slugParam, 'params');

router.get('/planos', a(c.planos));
router.get('/produtos', a(c.produtos));
router.get('/produtos/:slug', a(c.produto));

// Administração do catálogo (e-mails em ADMIN_EMAILS ou usuários com papel admin)
router.post('/produtos', ...admin, validar(s.produtoNovo), a(c.criarProduto));
router.patch('/produtos/:slug', ...admin, porSlug, validar(s.produtoEdicao), a(c.editarProduto));
router.delete('/produtos/:slug', ...admin, porSlug, a(c.excluirProduto));
router.post('/planos', ...admin, validar(s.planoNovo), a(c.criarPlano));
router.patch('/planos/:slug', ...admin, porSlug, validar(s.planoEdicao), a(c.editarPlano));
router.delete('/planos/:slug', ...admin, porSlug, a(c.excluirPlano));

router.get('/parceiros', todo('Parceiros'));
router.post('/parceiros/solicitacoes', todo('Parceiros'));
router.get('/colaboradores', todo('Colaboradores'));

module.exports = router;
