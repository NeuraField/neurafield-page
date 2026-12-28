/** Monta o app Express (separado do server.js para facilitar testes). */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const db = require('./db');
const estado = require('./db/estado');
const routes = require('./routes');
const limite = require('./middlewares/rateLimit');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.set('trust proxy', 1);              // Render fica atrás de um proxy (IP real para o rate limit)
app.use(require('./middlewares/ipReal'));
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN.includes('*') ? '*' : env.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Disposition', 'Retry-After'],   // o site lê o nome do arquivo baixado
  maxAge: 86400,
}));
// Planilha salva pelo editor pode ter até 10 MB: a ponte /neuraflow repassa o corpo direto, sem ler aqui
const lerJson = express.json({ limit: '1mb' });
const repassaDireto = (req) => req.method === 'PUT' && /^\/neuraflow\/sheet\/planilhas\/[^/]+\/?$/i.test(req.path);
app.use((req, res, next) => (repassaDireto(req) ? next() : lerJson(req, res, next)));
app.use(limite.api);

// Usado pelo Render e pelo UptimeRobot a toda hora: NÃO consulta o banco (senão ele nunca dorme e as horas grátis acabam).
// 503 só enquanto a primeira tentativa de preparar o banco roda; depois a API está no ar, com ou sem banco.
app.get('/health', (req, res) => {
  const iniciando = !estado.pronto && !estado.tentou;
  res.status(iniciando ? 503 : 200).json({
    status: estado.pronto ? 'online' : iniciando ? 'iniciando' : 'sem_banco',
    sistema: 'NeuraField API', versao: require('../package.json').version, uptime: `${Math.floor(process.uptime())}s`,
  });
});

// Diagnóstico manual: consulta o banco de verdade
app.get('/health/banco', limite.diagnostico, async (req, res) => {
  const inicio = Date.now();
  let erro = null;
  try { await db.ping(); } catch (err) { erro = err.code || 'sem_resposta'; }
  res.status(erro ? 503 : 200).json({ banco: erro ? 'desconectado' : 'conectado', erro, ms: Date.now() - inicio });
});

// Banco ainda não respondeu: avisa na hora em vez de deixar cada pedido esperar
app.use((req, res, next) => {
  if (estado.pronto) return next();
  res.set('Retry-After', '30').status(503).json({ erro: 'O site está voltando. Tente de novo em um minuto.' });
});

app.use('/', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
