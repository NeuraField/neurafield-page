/** Variáveis de ambiente centralizadas. Veja backend/.env.example. */
require('dotenv').config();

const list = (v, fallback) => (v || fallback).split(',').map((s) => s.trim()).filter(Boolean);
const bool = (v, fallback) => (v === undefined || v === '' ? fallback : /^(1|true|sim|yes)$/i.test(v));

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 3000,

  // Banco (Neon): postgresql://usuario:senha@host/neondb?sslmode=require
  DATABASE_URL: process.env.DATABASE_URL || '',
  DB_POOL_MAX: Number(process.env.DB_POOL_MAX) || 10,

  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES: process.env.JWT_EXPIRES || '7d',

  // Sites que podem chamar a API (separados por vírgula)
  CORS_ORIGIN: list(process.env.CORS_ORIGIN, 'http://localhost:5173,http://localhost:4173'),
  // Endereço público do frontend (para os links de volta do Mercado Pago)
  FRONTEND_URL: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  // Endereço público desta API (para o webhook do Mercado Pago)
  API_PUBLIC_URL: (process.env.API_PUBLIC_URL || '').replace(/\/$/, ''),

  // Validação de e-mail: confere se o domínio existe e recebe e-mails (registro MX)
  EMAIL_CHECK_MX: bool(process.env.EMAIL_CHECK_MX, true),

  // Mercado Pago
  MP_ACCESS_TOKEN: process.env.MP_ACCESS_TOKEN || '',
  MP_WEBHOOK_SECRET: process.env.MP_WEBHOOK_SECRET || '',
  MP_STATEMENT_DESCRIPTOR: process.env.MP_STATEMENT_DESCRIPTOR || 'NEURAFIELD',

  // E-mails com permissão de administrador (criar, editar e excluir produtos, pacotes e planos)
  ADMIN_EMAILS: list(process.env.ADMIN_EMAILS, '').map((e) => e.toLowerCase()),

  // Contas da própria NeuraField: plano máximo e todos os produtos, sem pagar.
  OWNER_EMAILS: list(process.env.OWNER_EMAILS, '').map((e) => e.toLowerCase()),

  // NeuraFlow (neura-api): NeuraBot, NeuraSheet e NeuraWave
  NEURAFLOW_URL: (process.env.NEURAFLOW_URL || 'http://localhost:8000').replace(/\/$/, ''),
  NEURAFLOW_CHAVE_SERVICO: process.env.NEURAFLOW_CHAVE_SERVICO || '',

  // Envio de e-mails (Resend). Sem a chave, os e-mails só aparecem no log da API.
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'NeuraField <onboarding@resend.dev>',
};

env.isProd = env.NODE_ENV === 'production';

if (!env.JWT_SECRET) {
  if (env.isProd) throw new Error('JWT_SECRET é obrigatório em produção.');
  env.JWT_SECRET = 'neurafield_dev_secret_nao_use_em_producao';
  if (env.NODE_ENV !== 'test') console.warn('⚠️  JWT_SECRET não definido — usando segredo de desenvolvimento.');
}

module.exports = env;
