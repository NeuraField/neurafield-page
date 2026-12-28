const router = require('express').Router();
const c = require('../controllers/auth.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const limite = require('../middlewares/rateLimit');
const { talvezLogado } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.use(limite.auth);
router.post('/cadastro', validar(s.cadastro), a(c.cadastro));
router.post('/login', validar(s.login), a(c.login));
router.post('/login/2fa', validar(s.login2fa), a(c.login2fa));
router.post('/passkey/opcoes', a(c.opcoesPasskey));
router.post('/passkey', validar(s.loginPasskey), a(c.loginPasskey));
router.post('/recuperar-senha', validar(s.recuperarSenha), a(c.recuperarSenha));
router.post('/redefinir-senha', validar(s.redefinirSenha), a(c.redefinirSenha));
router.post('/verificar-email', talvezLogado, validar(s.verificarEmail), a(c.verificarEmail));

module.exports = router;
