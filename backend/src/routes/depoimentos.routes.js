/** Depoimentos: lista pública dos aprovados e o depoimento da própria conta (criar, editar, apagar). */
const router = require('express').Router();
const validar = require('../middlewares/validate');
const s = require('../validators/schemas');
const limite = require('../middlewares/rateLimit');
const { autenticar } = require('../middlewares/auth');
const depoimentos = require('../services/depoimentos.service');
const a = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

router.get('/', a(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json(await depoimentos.publicos());
}));

router.get('/meu', autenticar, a(async (req, res) => {
  res.json({ depoimento: await depoimentos.meu(req.user.id) });
}));

// E-mail confirmado evita depoimento de conta falsa
router.put('/meu', autenticar, limite.auth, validar(s.depoimento), a(async (req, res) => {
  if (!req.user.email_verificado) throw new AppError('Confirme seu e-mail para deixar um depoimento.', 403, 'email');
  const depoimento = await depoimentos.salvar(req.user.id, req.body);
  res.json({ depoimento, mensagem: 'Obrigado! Seu depoimento aparece no site assim que a equipe da NF aprovar.' });
}));

router.delete('/meu', autenticar, a(async (req, res) => {
  if (!(await depoimentos.apagar(req.user.id))) throw new AppError('Você ainda não tem depoimento.', 404);
  res.json({ removido: true });
}));

module.exports = router;
