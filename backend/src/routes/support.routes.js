/** Chat de suporte do site (aberto a visitantes; se estiver logado, o bot sabe quem é). */
const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const tokenService = require('../services/token.service');
const suporte = require('../services/suporte.service');
const validar = require('../middlewares/validate');
const a = require('../utils/asyncHandler');

const limite = rateLimit({
  windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { erro: 'Muitas mensagens seguidas. Aguarde alguns minutos.' },
});

const mensagem = z.object({
  mensagem: z.string().trim().min(1, 'Escreva sua mensagem').max(1500, 'Mensagem muito longa'),
  conversaId: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/, 'Conversa inválida'),
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(254).optional(),
});

/** Login opcional: não bloqueia quem não está logado. */
async function talvezLogado(req, res, next) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = tokenService.verificar(h.slice(7));
      const u = p.etapa ? null : await users.findById(p.id);
      if (u?.ativo && (p.v ?? 0) === (u.sessao_versao ?? 0)) req.user = u;
    } catch { /* visitante */ }
  }
  next();
}

router.post('/mensagem', limite, talvezLogado, validar(mensagem), a(async (req, res) => {
  res.json(await suporte.responder({ ...req.body, usuario: req.user, ip: req.ip }));
}));

const chamado = z.object({
  conversaId: mensagem.shape.conversaId,
  email: z.string().trim().toLowerCase().email('Informe um e-mail para a resposta').max(254),
  mensagem: z.string().trim().min(3, 'Conte em poucas palavras o que aconteceu').max(3000),
});

/** "Falar com a equipe": abre (ou complementa) o chamado da conversa. */
router.post('/chamado', limite, talvezLogado, validar(chamado), a(async (req, res) => {
  const id = await suporte.abrirChamado({ conversaId: req.body.conversaId, usuario: req.user,
    email: req.body.email, resumo: req.body.mensagem });
  res.status(201).json({ chamado: id, mensagem: 'Recebemos! A equipe da NeuraField responde no seu e-mail.' });
}));

module.exports = router;
