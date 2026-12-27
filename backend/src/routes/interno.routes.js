/** Rotas que só a neura-api chama, com a chave de serviço (nunca o navegador). */
const crypto = require('crypto');
const router = require('express').Router();
const { z } = require('zod');
const env = require('../config/env');
const { CHAVE_DEV } = require('../services/neuraflow.service');
const notificacoes = require('../services/notificacoes.service');
const validar = require('../middlewares/validate');
const a = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest();

function exigirChave(req, res, next) {
  const esperada = env.NEURAFLOW_CHAVE_SERVICO || (env.isProd ? '' : CHAVE_DEV);
  // Compara os resumos: mesmo tamanho sempre, e o tempo de resposta não conta quantas letras estão certas
  if (!esperada || !crypto.timingSafeEqual(sha256(req.get('X-NF-Chave-Servico') || ''), sha256(esperada))) {
    return res.status(401).json({ erro: 'Chave de serviço inválida.' });
  }
  next();
}

const evento = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  usuario: z.string().uuid(),
  tipo: z.enum(notificacoes.TIPOS),
  titulo: z.string().trim().min(1).max(120),
  texto: z.string().trim().max(600).default(''),
  // Só caminho do próprio site: "//outro.com" e "/\outro.com" o navegador trata como endereço de fora
  link: z.string().max(200).regex(/^(\/(?![/\\])[^\s\\]*)?$/, 'O link precisa ser um caminho do site').nullish(),
});

router.post('/eventos', exigirChave, validar(evento), a(async (req, res) => {
  const novo = await notificacoes.receber(req.body);
  if (novo === null) throw new AppError('Conta não encontrada.', 404);
  res.json({ ok: true, novo });
}));

module.exports = router;
