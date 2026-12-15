const router = require('express').Router();
const c = require('../controllers/user.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const { autenticar, exigirPermissao } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.use(autenticar);
router.get('/perfil', a(c.perfil));
router.patch('/perfil', validar(s.atualizarPerfil), a(c.atualizarPerfil));
router.put('/senha', validar(s.trocarSenha), a(c.trocarSenha));
router.post('/teste-gratis', a(c.comecarTeste));
router.post('/verificar-email/reenviar', a(c.reenviarConfirmacao));
router.put('/preferencias', validar(s.preferencias), a(c.salvarPreferencias));
router.get('/', exigirPermissao('usuarios'), a(c.listar));
// TODO: router.post('/foto', upload.single('foto'), a(c.enviarFoto));

module.exports = router;
