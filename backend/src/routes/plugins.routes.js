/** Plugins e extensões — reservado. */
const router = require('express').Router();
const { autenticar } = require('../middlewares/auth');
const todo = require('../utils/notImplemented');

router.use(autenticar);
router.get('/', todo('Plugins'));
router.put('/:id', todo('Plugins'));

module.exports = router;
