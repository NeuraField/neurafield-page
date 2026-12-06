/** NeuraPlace, Planos, NeuraPartners e NeuraCollaborators — reservado. */
const router = require('express').Router();
const todo = require('../utils/notImplemented');

router.get('/produtos', todo('Produtos'));
router.get('/produtos/:id', todo('Produtos'));
router.get('/planos', todo('Planos'));
router.get('/parceiros', todo('Parceiros'));
router.post('/parceiros/solicitacoes', todo('Parceiros'));
router.get('/colaboradores', todo('Colaboradores'));

module.exports = router;
