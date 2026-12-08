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
const { autenticar } = require('../middlewares/auth');

const MAX_UPLOAD = 21 * 1024 * 1024;   // a neura-api aceita até 20 MB por planilha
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

router.use(autenticar, limite);

router.all('/*', async (req, res, next) => {
  try {
    const exigido = produtoExigido(req.path);
    const alvo = destino(req.path);
    if (exigido === false || !alvo) return res.status(404).json({ erro: 'Rota não encontrada.' });

    const publico = users.toPublic(req.user, await users.productSlugs(req.user.id));
    const { produtos } = publico;
    const liberado = exigido ? produtos.includes(exigido) : produtos.some((p) => users.PRODUTOS_NEURAFLOW.includes(p));
    if (!liberado) {
      return res.status(403).json({ erro: 'Este produto é liberado depois da compra no NeuraPlace.' });
    }
    if (!env.NEURAFLOW_CHAVE_SERVICO && env.isProd) {
      return res.status(503).json({ erro: 'NeuraFlow não configurado (NEURAFLOW_CHAVE_SERVICO).' });
    }

    const tipo = req.headers['content-type'] || '';
    const multipart = tipo.startsWith('multipart/form-data');
    if (multipart && Number(req.headers['content-length'] || 0) > MAX_UPLOAD) {
      return res.status(413).json({ erro: 'Arquivo maior que 20 MB.' });
    }

    const headers = {
      'X-NF-Chave-Servico': env.NEURAFLOW_CHAVE_SERVICO || 'dev-chave-servico-nao-use-em-producao',
      'X-NF-Usuario': req.user.id,
      'X-NF-Plano': users.ehProprietario(req.user) ? 'proprietario' : publico.plano,
      'X-NF-Produtos': produtos.filter((p) => users.PRODUTOS_NEURAFLOW.includes(p)).join(','),
    };
    let body;
    if (!['GET', 'HEAD', 'DELETE'].includes(req.method)) {
      if (multipart) {
        // Upload (NeuraSheet): o corpo não foi lido pelo express.json, então repassamos o fluxo como veio.
        headers['Content-Type'] = tipo;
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
