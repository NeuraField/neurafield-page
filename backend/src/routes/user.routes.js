const router = require('express').Router();
const c = require('../controllers/user.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const { autenticar, exigirPermissao } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');
const limite = require('../middlewares/rateLimit');

router.use(autenticar);
router.get('/perfil', a(c.perfil));
router.patch('/perfil', validar(s.atualizarPerfil), a(c.atualizarPerfil));
router.put('/senha', limite.auth, validar(s.trocarSenha), a(c.trocarSenha));
router.post('/teste-gratis', a(c.comecarTeste));
router.post('/verificar-email/reenviar', a(c.reenviarConfirmacao));
router.put('/preferencias', validar(s.preferencias), a(c.salvarPreferencias));
router.get('/', exigirPermissao('usuarios'), a(c.listar));
// Exclusão da conta: senha + 2º fator (se ligado) + digitar EXCLUIR. Limite de tentativas igual ao do login.
router.delete('/conta', limite.auth, validar(s.excluirConta), a(c.excluirConta));
router.put('/foto', validar(s.foto), a(c.salvarFoto));
router.delete('/foto', a(c.removerFoto));

module.exports = router;
