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

// Um teste grátis por pessoa, mesmo depois de excluir a conta (a rota do teste continua em user.routes)
router.post('/usuarios/teste-gratis', require('../middlewares/auth').autenticar, a(require('../services/beneficios.service').umTestePorPessoa));
router.use('/usuarios', require('./user.routes'));
router.use('/pedidos', require('./orders.routes'));
router.use('/pagamentos', require('./payments.routes'));
router.use('/manager', require('./manager.routes'));
router.use('/seguranca', require('./security.routes'));
router.use('/neuraflow', require('./neuraflow.routes'));
router.use('/suporte', require('./support.routes'));
router.use('/nf-painel', require('./painel.routes'));
router.use('/depoimentos', require('./depoimentos.routes'));
router.use('/notificacoes', require('./notificacoes.routes'));
router.use('/indicacoes', require('./indicacoes.routes'));
router.use('/interno', require('./interno.routes'));       // só a neura-api, com a chave de serviço

// Tabela pública do que cada plano libera: responde na hora, sem esperar a neura-api acordar
router.get('/planos/recursos', (req, res) => res.json(require('../services/planosRecursos.service').ler()));
router.use('/', require('./catalog.routes'));

module.exports = router;
