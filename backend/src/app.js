/** Monta o app Express (separado do server.js para facilitar testes). */
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cors({
  origin: env.CORS_ORIGIN.includes('*') ? '*' : env.CORS_ORIGIN,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.get('/health', (req, res) => res.json({
  status: 'online', sistema: 'NeuraField API', versao: '3.0.0',
  banco: mongoose.connection.readyState === 1 ? 'conectado' : 'desconectado',
  uptime: `${Math.floor(process.uptime())}s`,
}));

app.use('/', routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
