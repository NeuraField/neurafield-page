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

router.use('/usuarios', require('./user.routes'));
router.use('/pedidos', require('./orders.routes'));
router.use('/pagamentos', require('./payments.routes'));
router.use('/manager', require('./manager.routes'));
router.use('/seguranca', require('./security.routes'));
router.use('/api-keys', require('./apiKeys.routes'));
router.use('/plugins', require('./plugins.routes'));
router.use('/neuraflow', require('./neuraflow.routes'));
router.use('/suporte', require('./support.routes'));
router.use('/nf-painel', require('./painel.routes'));
router.use('/depoimentos', require('./depoimentos.routes'));

// Tabela pública do que cada plano libera (vem da neura-api, que aplica os limites). Cache de 5 minutos.
let tabelaPlanos = { dados: null, em: 0 };
router.get('/planos/recursos', a(async (req, res) => {
  if (!tabelaPlanos.dados || Date.now() - tabelaPlanos.em > 5 * 60_000) {
    tabelaPlanos = { dados: await require('../services/neuraflow.service').chamar('GET', '/v1/planos'), em: Date.now() };
  }
  res.json(tabelaPlanos.dados);
}));
router.use('/', require('./catalog.routes'));

module.exports = router;
