/** Segurança da conta: 2FA (TOTP), códigos de recuperação, passkeys, sessões, exportação e backups. */
const router = require('express').Router();
const c = require('../controllers/security.controller');
const s = require('../validators/schemas');
const validar = require('../middlewares/validate');
const limite = require('../middlewares/rateLimit');
const { autenticar } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');

const porId = validar(s.uuidParam, 'params');

router.use(autenticar);
router.get('/', a(c.resumo));

router.post('/2fa/iniciar', limite.auth, validar(s.soSenha), a(c.iniciar2fa));
router.post('/2fa/confirmar', limite.auth, validar(s.confirmar2fa), a(c.confirmar2fa));
router.post('/2fa/desligar', limite.auth, validar(s.desligar2fa), a(c.desligar2fa));
router.post('/codigos-recuperacao', limite.auth, validar(s.soSenha), a(c.novosCodigos));

router.get('/passkeys', a(c.listarPasskeys));
router.post('/passkeys/opcoes', limite.auth, validar(s.confirmarDono), a(c.opcoesPasskey));
router.post('/passkeys', validar(s.registroPasskey), a(c.registrarPasskey));
router.delete('/passkeys/:id', porId, a(c.removerPasskey));

router.post('/sessoes/sair-de-todos', a(c.sairDeTodos));

router.get('/exportar-dados', a(c.exportar));
router.get('/backups', a(c.listarBackups));
router.post('/backups', a(c.criarBackup));
router.get('/backups/:id', porId, a(c.baixarBackup));
router.delete('/backups/:id', porId, a(c.apagarBackup));

module.exports = router;
