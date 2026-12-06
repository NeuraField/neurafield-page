const router = require('express').Router();
const c = require('../controllers/auth.controller');
const v = require('../validators/auth.validator');
const a = require('../utils/asyncHandler');

router.post('/cadastro', v.cadastro, a(c.cadastro));
router.post('/login', v.login, a(c.login));
router.post('/recuperar-senha', a(c.recuperarSenha));

module.exports = router;
