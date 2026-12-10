/** Consultas SQL da tabela users. */
const db = require('../db');

const COLUNAS = `id, nome, email, foto_url, role, ativo, email_verificado, plano, plano_expira_em, teste_usado_em,
  preferencias, two_factor_ativo, sessao_versao, ultimo_login_em, created_at, updated_at`;

exports.findById = async (id) =>
  (await db.query(`SELECT ${COLUNAS} FROM users WHERE id = $1`, [id])).rows[0] || null;

exports.findByEmail = async (email, { comSenha = false } = {}) =>
  (await db.query(`SELECT ${COLUNAS}${comSenha ? ', senha_hash' : ''} FROM users WHERE email = $1`,
    [String(email).toLowerCase()])).rows[0] || null;

exports.findSenhaHash = async (id) =>
  (await db.query('SELECT senha_hash FROM users WHERE id = $1', [id])).rows[0]?.senha_hash || null;

exports.create = async ({ nome, email, senhaHash, termosVersao = null }) =>
  (await db.query(
    `INSERT INTO users (nome, email, senha_hash, termos_aceitos_em, termos_versao)
     VALUES ($1, $2, $3, CASE WHEN $4::text IS NULL THEN NULL ELSE now() END, $4) RETURNING ${COLUNAS}`,
    [nome, email.toLowerCase(), senhaHash, termosVersao],
  )).rows[0];

exports.updateProfile = async (id, { nome, email }) =>
  (await db.query(
    `UPDATE users SET nome = COALESCE($2::text, nome), email = COALESCE($3::text, email),
       email_verificado = CASE WHEN $3::text IS NOT NULL AND $3::text <> email THEN false ELSE email_verificado END
     WHERE id = $1 RETURNING ${COLUNAS}`,
    [id, nome ?? null, email ? email.toLowerCase() : null],
  )).rows[0];

exports.updatePassword = (id, senhaHash) =>
  db.query('UPDATE users SET senha_hash = $2 WHERE id = $1', [id, senhaHash]);

/** Mescla as preferências novas com as que já existem (jsonb ||). */
exports.mergePreferences = async (id, prefs) =>
  (await db.query(
    'UPDATE users SET preferencias = preferencias || $2::jsonb WHERE id = $1 RETURNING preferencias',
    [id, JSON.stringify(prefs)],
  )).rows[0]?.preferencias;

exports.touchLogin = (id) => db.query('UPDATE users SET ultimo_login_em = now() WHERE id = $1', [id]);

exports.listActive = async () =>
  (await db.query(`SELECT ${COLUNAS} FROM users WHERE ativo ORDER BY created_at DESC LIMIT 500`)).rows;

/** Slugs dos produtos ativos do usuário (o NeuraManager libera quando há pelo menos um). */
exports.productSlugs = async (userId) =>
  (await db.query(
    `SELECT p.slug FROM user_products up JOIN products p ON p.id = up.product_id
     WHERE up.user_id = $1 AND up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now())`,
    [userId],
  )).rows.map((r) => r.slug);

/** Papel efetivo: quem está em ADMIN_EMAILS é sempre administrador. */
exports.papel = (u) => (require('../config/env').ADMIN_EMAILS.includes(String(u.email).toLowerCase()) ? 'admin' : u.role);

/** Produtos da NeuraFlow (slugs do catálogo). */
exports.PRODUTOS_NEURAFLOW = ['neurabot', 'neurasheet', 'neurawave'];
/** Plano mais completo do catálogo, usado pelas contas da própria NeuraField. */
exports.PLANO_MAXIMO = 'core';
/** Planos que incluem os três produtos da NeuraFlow (os antigos continuam valendo para quem já tem). */
exports.PLANOS_COM_PRODUTOS = ['essencial', 'core', 'profissional', 'empresarial', 'teste'];
/** Teste grátis do Core: plano "teste" até plano_expira_em. */
exports.PLANO_TESTE = 'teste';

const planoAtivo = (u) => u.plano !== 'gratuito' && (!u.plano_expira_em || new Date(u.plano_expira_em) > new Date());
exports.planoAtivo = planoAtivo;

/** Contas da NeuraField (OWNER_EMAILS): plano máximo e todos os produtos, sem pagar. */
exports.ehProprietario = (u) => require('../config/env').OWNER_EMAILS.includes(String(u.email).toLowerCase());

/**
 * Plano que vai para a neura-api (limites de IA): "proprietario", o plano se ainda vale, ou "gratuito".
 * Um plano vencido nunca passa adiante (antes ia o nome do plano mesmo depois de vencer).
 */
exports.planoNeuraflow = (u) => {
  if (exports.ehProprietario(u)) return 'proprietario';
  return planoAtivo(u) ? u.plano : 'gratuito';
};

/** Formato devolvido para o frontend (nunca inclui senha nem segredo do 2FA). */
exports.toPublic = (u, produtos = []) => {
  const dona = exports.ehProprietario(u);
  const ativo = planoAtivo(u);
  const doPlano = dona || (ativo && exports.PLANOS_COM_PRODUTOS.includes(u.plano)) ? exports.PRODUTOS_NEURAFLOW : [];
  const todos = [...new Set([...produtos, ...doPlano])];
  // Nível que vale para limites e recursos: Core, Essencial (plano ou produto avulso) ou nenhum
  let nivel = null;
  if (dona) nivel = 'proprietario';
  else if (ativo && exports.PLANOS_COM_PRODUTOS.includes(u.plano)) nivel = u.plano === 'essencial' ? 'essencial' : 'core';
  else if (todos.some((p) => exports.PRODUTOS_NEURAFLOW.includes(p))) nivel = 'essencial';
  const emTeste = !dona && ativo && u.plano === exports.PLANO_TESTE;
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    foto: u.foto_url,
    role: exports.papel(u),
    emailVerificado: u.email_verificado,
    plano: dona ? exports.PLANO_MAXIMO : u.plano,
    planoExpiraEm: dona ? null : u.plano_expira_em,
    produtos: todos,
    nivel,
    proprietario: dona,
    // Teste grátis do Core: em andamento (com a data do fim) e se a conta ainda pode começar um
    teste: emTeste ? { expiraEm: u.plano_expira_em } : null,
    testeUsado: Boolean(u.teste_usado_em),
    // Liberado com qualquer produto ativo OU um plano pago
    temAcessoManager: todos.length > 0 || ativo,
    // Chaves com "_" são internas (ex.: último passo do 2FA)
    preferencias: Object.fromEntries(Object.entries(u.preferencias || {}).filter(([k]) => !k.startsWith('_'))),
    twoFactorAtivo: u.two_factor_ativo,
    criadoEm: u.created_at,
  };
};
