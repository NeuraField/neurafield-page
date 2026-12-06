/** Monta o app Express (separado do server.js para facilitar testes). */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const db = require('./db');
const routes = require('./routes');
const limite = require('./middlewares/rateLimit');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.set('trust proxy', 1);              // Render fica atrás de um proxy (IP real para o rate limit)
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN.includes('*') ? '*' : env.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
}));
app.use(express.json({ limit: '1mb' }));
app.use(limite.api);

app.get('/health', async (req, res) => {
  let banco = 'desconectado';
  try { if (await db.ping()) banco = 'conectado'; } catch { /* informado abaixo */ }
  res.status(banco === 'conectado' ? 200 : 503).json({
    status: banco === 'conectado' ? 'online' : 'degradado',
    sistema: 'NeuraField API', versao: require('../package.json').version,
    banco, uptime: `${Math.floor(process.uptime())}s`,
  });
});

app.use('/', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
