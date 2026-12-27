/**
 * NeuraFlow — ponte entre o site e a neura-api (NeuraBot, NeuraSheet, NeuraWave).
 *
 * O navegador chama /neuraflow/...; aqui conferimos o login e se o usuário tem o produto,
 * e repassamos para a neura-api com a chave de serviço e o id do usuário.
 * A chave de serviço nunca sai deste servidor.
 *
 *   /neuraflow/bot/*            → /v1/bot/*            (exige neurabot)
 *   /neuraflow/sheet/*          → /v1/sheet/*          (exige neurasheet)
 *   /neuraflow/wave/*           → /v1/wave/*           (exige neurawave)
 *   /neuraflow/preferencias/:p  → /v1/preferencias/:p  (exige o produto :p)
 *   /neuraflow/metricas/:p      → /v1/metricas/:p      (exige o produto :p)
 *   /neuraflow/conectar/*, /neuraflow/canais/*         (exige qualquer produto NeuraFlow)
 *   /neuraflow/uso              → /v1/uso             (cota de IA do mês do cliente, por produto)
 *   /neuraflow/neura/*          → /v1/neura/*         (prompts, memória e recursos do plano; qualquer produto)
 *   /neuraflow/status           → /health
 *
 * Cada chamada leva o plano e os produtos do cliente: a neura-api usa isso para o limite de IA
 * de cada um (um cliente nunca gasta a cota dos outros). O dono (OWNER_EMAILS) vai como "proprietario".
 */
const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const neuraflow = require('../services/neuraflow.service');
const despertador = require('../services/despertador.service');
const { autenticar } = require('../middlewares/auth');

const MAX_UPLOAD = 11 * 1024 * 1024;   // a neura-api aceita até 10 MB por planilha (o resto é a embalagem do envio)
const PRODUTO = { bot: 'neurabot', sheet: 'neurasheet', wave: 'neurawave' };
// Cabeçalhos da resposta da neura-api que repassamos ao navegador
const REPASSAR = ['content-type', 'content-disposition'];

const limite = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  skip: () => env.NODE_ENV === 'test',
  message: { erro: 'Muitas requisições aos produtos. Aguarde um minuto.' },
});

/** Qual produto a rota exige. null = qualquer produto NeuraFlow. */
function produtoExigido(caminho) {
  const [, primeiro, segundo] = caminho.split('/');
  if (PRODUTO[primeiro]) return PRODUTO[primeiro];
  if (['preferencias', 'metricas'].includes(primeiro)) return users.PRODUTOS_NEURAFLOW.includes(segundo) ? segundo : false;
  if (['conectar', 'canais', 'status', 'uso', 'neura'].includes(primeiro)) return null;
  return false;   // rota desconhecida
}

function destino(caminho) {
  if (caminho === '/status') return '/health';
  const [, primeiro] = caminho.split('/');
  return PRODUTO[primeiro] || ['preferencias', 'metricas', 'conectar', 'canais', 'uso', 'neura'].includes(primeiro) ? `/v1${caminho}` : null;
}

/**
 * O caminho tem de chegar na neura-api exatamente como foi conferido aqui. Um '..' (ou a forma codificada dele) passaria
 * na conferência do produto e, ao montar o endereço, viraria outra rota, inclusive as de administração.
 */
function caminhoSeguro(alvo) {
  if (/\\|%2e|%2f|%5c/i.test(alvo)) return false;
  try { return new URL(alvo, env.NEURAFLOW_URL).pathname === alvo; } catch { return false; }
}

router.use(autenticar, limite);

router.all('/*', async (req, res, next) => {
  try {
    const exigido = produtoExigido(req.path);
    const alvo = destino(req.path);
    if (exigido === false || !alvo || !caminhoSeguro(alvo)) return res.status(404).json({ erro: 'Rota não encontrada.' });

    const comprados = await users.productSlugs(req.user.id);
    const { produtos } = neuraflow.acesso(req.user, comprados);
    const liberado = exigido ? produtos.includes(exigido) : produtos.length > 0;
    if (!liberado) {
      return res.status(403).json({ erro: 'Este produto é liberado depois da compra no NeuraPlace.' });
    }
    if (!env.NEURAFLOW_CHAVE_SERVICO && env.isProd) {
      return res.status(503).json({ erro: 'NeuraFlow não configurado (NEURAFLOW_CHAVE_SERVICO).' });
    }

    const tipo = req.headers['content-type'] || '';
    // Upload e planilha salva pelo editor: o corpo não foi lido pelo express.json (app.js), então segue o fluxo como veio
    const direto = tipo.startsWith('multipart/form-data') || (req.method === 'PUT' && req.body === undefined);
    if (direto && Number(req.headers['content-length'] || 0) > MAX_UPLOAD) {
      return res.status(413).json({ erro: 'Arquivo maior que 10 MB.' });
    }

    const headers = neuraflow.cabecalhos(req.user, comprados);
    let body;
    if (!['GET', 'HEAD', 'DELETE'].includes(req.method)) {
      if (direto) {
        headers['Content-Type'] = tipo || 'application/json';
        body = req;
      } else {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(req.body ?? {});
      }
    }

    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    let resposta;
    try {
      resposta = await fetch(`${env.NEURAFLOW_URL}${alvo}${query}`, {
        method: req.method, headers, body, duplex: body === req ? 'half' : undefined,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (err) {
      console.error('❌ neura-api fora do ar:', err.message);
      return res.status(503).json({ erro: 'Os produtos NeuraFlow estão fora do ar no momento. Tente em instantes.' });
    }

    neuraflow.marcarAcordada();
    // 401 daqui é a chave de serviço errada entre os dois servidores, não o login do cliente: não pode deslogar ninguém
    if (resposta.status === 401) {
      console.error('❌ neura-api recusou a chave de serviço (NEURAFLOW_CHAVE_SERVICO diferente de NEURA_CHAVE_SERVICO).');
      return res.status(502).json({ erro: 'Os produtos estão com um problema do nosso lado. Tente de novo mais tarde.' });
    }

    // Post agendado, remarcado ou cancelado: refaz a hora de acordar a neura-api
    if (resposta.ok && req.method !== 'GET' && req.path.startsWith('/wave/posts')) despertador.mudou();

    res.status(resposta.status);
    for (const h of REPASSAR) {
      const v = resposta.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    res.send(Buffer.from(await resposta.arrayBuffer()));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
