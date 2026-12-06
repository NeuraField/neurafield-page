/** API Keys — reservado. Ver models/ApiKey.js. */
const router = require('express').Router();
const { autenticar } = require('../middlewares/auth');
const todo = require('../utils/notImplemented');

router.use(autenticar);
router.get('/', todo('API Keys'));
router.post('/', todo('API Keys'));      // gerar: crypto.randomBytes(32) → salvar só o hash
router.delete('/:id', todo('API Keys'));

module.exports = router;
