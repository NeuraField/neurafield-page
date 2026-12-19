/** Variáveis de ambiente centralizadas. Veja backend/.env.example. */
require('dotenv').config();

const list = (v, fallback) => (v || fallback).split(',').map((s) => s.trim()).filter(Boolean);
// Endereços de site: o navegador manda a origem sem barra no final, então "https://x.com/" vira "https://x.com"
const origens = (v, fallback) => list(v, fallback).map((s) => s.replace(/\/+$/, ''));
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
  CORS_ORIGIN: origens(process.env.CORS_ORIGIN, 'http://localhost:5173,http://localhost:4173'),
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
  // Chave PÚBLICA (APP_USR-... ou TEST-...): abre o formulário de cartão/Pix/boleto dentro do site.
  // Sem ela, o botão de pagar leva para a página do Mercado Pago (Checkout Pro).
  MP_PUBLIC_KEY: process.env.MP_PUBLIC_KEY || '',
  // Só para testar sem credenciais: mostra "Simular pagamento aprovado" no checkout. Ignorado em produção.
  PAGAMENTO_SIMULADO: bool(process.env.PAGAMENTO_SIMULADO, false),
  // Desconto (%) na primeira compra de cada conta. Vale só na primeira cobrança; as renovações são no valor cheio.
  // 0 desliga. Limitado a 90%.
  DESCONTO_PRIMEIRA_COMPRA: Math.min(90, Math.max(0, Number.parseInt(process.env.DESCONTO_PRIMEIRA_COMPRA ?? '20', 10) || 0)),
  // Desconto fixo (%) do plano anual sobre 12 mensalidades. O preço anual é sempre calculado a partir do mensal.
  // Teste grátis do Core: quantos dias (0 desliga). Uma vez por conta, só para quem nunca pagou.
  TESTE_DIAS: Math.min(30, Math.max(0, Number.parseInt(process.env.TESTE_DIAS ?? '7', 10) || 0)),
  DESCONTO_ANUAL: Math.min(90, Math.max(0, Number.parseInt(process.env.DESCONTO_ANUAL ?? '17', 10) || 0)),

  // E-mails com permissão de administrador (criar, editar e excluir produtos, pacotes e planos)
  ADMIN_EMAILS: list(process.env.ADMIN_EMAILS, '').map((e) => e.toLowerCase()),

  // Contas da própria NeuraField: plano máximo e todos os produtos, sem pagar.
  OWNER_EMAILS: list(process.env.OWNER_EMAILS, '').map((e) => e.toLowerCase()),

  // NeuraFlow (neura-api): NeuraBot, NeuraSheet e NeuraWave
  NEURAFLOW_URL: (process.env.NEURAFLOW_URL || 'http://localhost:8000').replace(/\/$/, ''),
  NEURAFLOW_CHAVE_SERVICO: process.env.NEURAFLOW_CHAVE_SERVICO || '',

  // Chave que cifra segredos no banco (segredo do 2FA). 32+ caracteres. Obrigatória em produção.
  CHAVE_CIFRA: process.env.CHAVE_CIFRA || '',

  // Passkeys (WebAuthn): domínio do site (sem https://) e endereço completo. Padrão: tirados de FRONTEND_URL.
  WEBAUTHN_RP_ID: process.env.WEBAUTHN_RP_ID || '',
  WEBAUTHN_ORIGIN: process.env.WEBAUTHN_ORIGIN || '',

  // Suporte da NF: conta da NeuraField cujo NeuraBot atende o chat de suporte do site (id do usuário dono).
  // Vazio = o chat de suporte responde só com o FAQ e abre chamado para a equipe.
  SUPORTE_USUARIO_ID: process.env.SUPORTE_USUARIO_ID || '',

  // Métricas da NF entram sozinhas numa planilha da NeuraSheet da própria NF (fonte de "entrada").
  // Crie a fonte no NeuraManager (NeuraSheet → Conexões → Receber dados) e cole o endereço e o token aqui.
  NF_METRICAS_URL: process.env.NF_METRICAS_URL || '',
  NF_METRICAS_TOKEN: process.env.NF_METRICAS_TOKEN || '',
  // Cotação usada no painel da NF para converter o custo da IA (em dólar) para reais. Atualize quando quiser.
  COTACAO_DOLAR: Number(process.env.COTACAO_DOLAR) || 5.5,
  // Liga as tarefas diárias (métricas para a NeuraSheet e backups automáticos). Desligado nos testes.
  TAREFAS: bool(process.env.TAREFAS, false),

  // Envio de e-mails (Resend). Sem a chave, os e-mails só aparecem no log da API.
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'NeuraField <onboarding@resend.dev>',

  // Versão dos Termos de Uso e da Política de Privacidade (data). Fica guardada no cadastro de cada conta.
  // Mude junto com frontend/src/lib/legal.ts quando os textos mudarem.
  TERMOS_VERSAO: '2026-12-10',
};

env.isProd = env.NODE_ENV === 'production';

const frontend = new URL(env.FRONTEND_URL);
env.WEBAUTHN_RP_ID = env.WEBAUTHN_RP_ID || frontend.hostname;
env.WEBAUTHN_ORIGIN = (env.WEBAUTHN_ORIGIN || frontend.origin).replace(/\/$/, '');
if (env.isProd && env.CHAVE_CIFRA.length < 32) throw new Error('CHAVE_CIFRA (32+ caracteres) é obrigatória em produção.');

if (!env.JWT_SECRET) {
  if (env.isProd) throw new Error('JWT_SECRET é obrigatório em produção.');
  env.JWT_SECRET = 'neurafield_dev_secret_nao_use_em_producao';
  if (env.NODE_ENV !== 'test') console.warn('⚠️  JWT_SECRET não definido — usando segredo de desenvolvimento.');
}

module.exports = env;
