const router = require('express').Router();
const c = require('../controllers/user.controller');
const { autenticar, autorizar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

router.get('/perfil', autenticar, a(c.perfil));
router.patch('/perfil', autenticar, a(c.atualizarPerfil));
router.put('/senha', autenticar, a(c.trocarSenha));
router.put('/preferencias', autenticar, a(c.salvarPreferencias));
router.get('/', autenticar, autorizar('admin'), a(c.listar));
// TODO: router.post('/foto', autenticar, upload.single('foto'), a(c.enviarFoto));

module.exports = router;
