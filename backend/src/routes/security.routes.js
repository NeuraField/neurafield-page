/** Privacidade e segurança — reservado. */
const router = require('express').Router();
const { autenticar } = require('../middlewares/auth');
const todo = require('../utils/notImplemented');

router.use(autenticar);
router.post('/2fa/iniciar', todo('2FA'));          // gera secret TOTP + QR code
router.post('/2fa/confirmar', todo('2FA'));        // valida o primeiro código
router.delete('/2fa', todo('2FA'));
router.post('/passkeys/registro', todo('Passkeys'));     // WebAuthn
router.get('/passkeys', todo('Passkeys'));
router.get('/sessoes', todo('Sessões'));
router.delete('/sessoes/outras', todo('Sessões'));
router.post('/exportar-dados', todo('Exportação de dados'));

module.exports = router;
