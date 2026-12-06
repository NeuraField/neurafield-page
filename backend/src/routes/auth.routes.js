const router = require('express').Router();
const c = require('../controllers/auth.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const limite = require('../middlewares/rateLimit');
const a = require('../utils/asyncHandler');

router.use(limite.auth);
router.post('/cadastro', validar(s.cadastro), a(c.cadastro));
router.post('/login', validar(s.login), a(c.login));
router.post('/recuperar-senha', validar(s.recuperarSenha), a(c.recuperarSenha));
router.post('/redefinir-senha', validar(s.redefinirSenha), a(c.redefinirSenha));

module.exports = router;
