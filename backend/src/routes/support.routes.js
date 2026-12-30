/** Chat de suporte do site (aberto a visitantes; se estiver logado, o bot sabe quem é). */
const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const env = require('../config/env');
const suporte = require('../services/suporte.service');
const validar = require('../middlewares/validate');
const { talvezLogado } = require('../middlewares/auth');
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

router.post('/mensagem', limite, talvezLogado, validar(mensagem), a(async (req, res) => {
  res.json(await suporte.responder({ ...req.body, usuario: req.user, ip: req.ip }));
}));

const RECEBIDO = {
  ajuda: 'Recebemos! A equipe da NeuraField responde no seu e-mail.',
  sugestao: 'Sugestão recebida. Obrigado por ajudar a melhorar a NeuraField!',
  erro: 'Recebemos! Obrigado por avisar. A equipe vai conferir.',
};

const chamado = z.object({
  tipo: z.enum(Object.keys(RECEBIDO)).default('ajuda'),
  conversaId: mensagem.shape.conversaId,
  email: z.string().trim().toLowerCase().email('Informe um e-mail para a resposta').max(254).optional(),
  mensagem: z.string().trim().min(3, 'Conte em poucas palavras o que aconteceu').max(3000),
}).refine((d) => d.tipo !== 'ajuda' || d.email, { path: ['email'], message: 'Informe um e-mail para a resposta' });

/** "Falar com a equipe" e as abas Sugestões e Reportar: abre (ou complementa) o chamado da conversa. */
router.post('/chamado', limite, talvezLogado, validar(chamado), a(async (req, res) => {
  const id = await suporte.falarComEquipe({ tipo: req.body.tipo, conversaId: req.body.conversaId, usuario: req.user, ip: req.ip,
    email: req.body.email, resumo: req.body.mensagem });
  res.status(201).json({ chamado: id, mensagem: RECEBIDO[req.body.tipo] });
}));

module.exports = router;
