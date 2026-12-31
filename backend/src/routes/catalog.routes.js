/** Catálogo (NeuraPlace e Planos): leitura pública e edição só para administradores. */
const router = require('express').Router();
const c = require('../controllers/catalog.controller');
const a = require('../utils/asyncHandler');
const todo = require('../utils/notImplemented');
const validar = require('../middlewares/validate');
const s = require('../validators/schemas');
const { autenticar, exigirPermissao } = require('../middlewares/auth');
const limite = require('../middlewares/rateLimit');
const parcerias = require('../services/parcerias.service');

// Editar o catálogo: cargos da equipe com a permissão "catalogo" (ver src/config/cargos.js)
const admin = [autenticar, exigirPermissao('catalogo')];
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

// Parceiros em destaque no NeuraPartners (só os aprovados que autorizaram aparecer)
router.get('/parceiros', a(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=300').json(await parcerias.emDestaque());
}));
// Formulário do NeuraPartners (público, com limite de envios por IP)
router.post('/parceiros/solicitacoes', limite.auth, validar(s.parceria), a(async (req, res) => {
  await parcerias.criar(req.body);
  res.status(201).json({ mensagem: 'Pedido de parceria enviado! A equipe da NF responde pelo e-mail informado.' });
}));
router.get('/colaboradores', todo('Colaboradores'));

module.exports = router;
