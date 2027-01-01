/** Consultas SQL da tabela users. */
const db = require('../db');
const cargos = require('../config/cargos');

const COLUNAS = `id, nome, email, foto_url, role, cargo, parceiro_nivel, ativo, email_verificado, plano, plano_expira_em, teste_usado_em,
  preferencias, two_factor_ativo, sessao_versao, ultimo_login_em, created_at, updated_at`;

exports.findById = async (id) =>
  (await db.query(`SELECT ${COLUNAS} FROM users WHERE id = $1`, [id])).rows[0] || null;

exports.findByEmail = async (email, { comSenha = false } = {}) =>
  (await db.query(`SELECT ${COLUNAS}${comSenha ? ', senha_hash' : ''} FROM users WHERE email = $1`,
    [String(email).toLowerCase()])).rows[0] || null;

exports.findSenhaHash = async (id) =>
  (await db.query('SELECT senha_hash FROM users WHERE id = $1', [id])).rows[0]?.senha_hash || null;

exports.create = async ({ nome, email, senhaHash, termosVersao = null, origem = null }) =>
  (await db.query(
    `INSERT INTO users (nome, email, senha_hash, termos_aceitos_em, termos_versao, origem)
     VALUES ($1, $2, $3, CASE WHEN $4::text IS NULL THEN NULL ELSE now() END, $4, $5) RETURNING ${COLUNAS}`,
    [nome, email.toLowerCase(), senhaHash, termosVersao, origem],
  )).rows[0];

exports.updateProfile = async (id, { nome, email }) =>
  (await db.query(
    `UPDATE users SET nome = COALESCE($2::text, nome), email = COALESCE($3::text, email),
       email_verificado = CASE WHEN $3::text IS NOT NULL AND $3::text <> email THEN false ELSE email_verificado END
     WHERE id = $1 RETURNING ${COLUNAS}`,
    [id, nome ?? null, email ? email.toLowerCase() : null],
  )).rows[0];

exports.updateFoto = async (id, foto) =>
  (await db.query(`UPDATE users SET foto_url = $2 WHERE id = $1 RETURNING ${COLUNAS}`, [id, foto])).rows[0];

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

/** O produto comprado ainda vale? (mesma regra em todo lugar) */
const PRODUTO_VALE = "up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now())";

/** Todas as contas ativas com os produtos comprados que ainda valem (para a sincronia com a neura-api). */
exports.listarComProdutos = async () => {
  const [contas, produtos] = await Promise.all([
    db.query(`SELECT ${COLUNAS} FROM users WHERE ativo`),
    db.query(`SELECT up.user_id, p.slug, (${PRODUTO_VALE}) AS vale
              FROM user_products up JOIN products p ON p.id = up.product_id`),
  ]);
  const porConta = new Map();
  for (const p of produtos.rows) porConta.set(p.user_id, [...(porConta.get(p.user_id) || []), p]);
  return contas.rows.map((user) => {
    const lista = porConta.get(user.id) || [];
    return { user, produtos: lista.filter((p) => p.vale).map((p) => p.slug), jaTeveProduto: lista.length > 0 };
  });
};

/** Slugs dos produtos ativos do usuário (o NeuraManager libera quando há pelo menos um). */
exports.productSlugs = async (userId) =>
  (await db.query(
    `SELECT p.slug FROM user_products up JOIN products p ON p.id = up.product_id
     WHERE up.user_id = $1 AND ${PRODUTO_VALE}`,
    [userId],
  )).rows.map((r) => r.slug);

/**
 * Papel antigo ("admin" ou "user"), mantido para quem ainda olha só ele: dono e administrador da equipe são "admin".
 * As permissões de verdade vêm do cargo (src/config/cargos.js).
 */
exports.papel = (u) => (['dono', 'admin'].includes(cargos.cargoDe(u)) ? 'admin' : 'user');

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

/** Contas da NeuraField (OWNER_EMAILS, com o e-mail confirmado): plano máximo e todos os produtos, sem pagar. */
exports.ehProprietario = (u) => Boolean(u.email_verificado)
  && require('../config/env').OWNER_EMAILS.includes(String(u.email).toLowerCase());

/** Conta da NF: as de OWNER_EMAILS e a equipe (dono, admin, suporte, membro). Parceiro e colaborador não contam. */
exports.contaDaNF = (u) => exports.ehProprietario(u) || cargos.daEquipe(u);

/**
 * Plano que vai para a neura-api (limites de IA): "proprietario", o plano se ainda vale, ou "gratuito".
 * Um plano vencido nunca passa adiante (antes ia o nome do plano mesmo depois de vencer).
 */
exports.planoNeuraflow = (u) => {
  if (exports.ehProprietario(u)) return 'proprietario';
  const plano = planoAtivo(u) ? u.plano : 'gratuito';
  const info = cargos.infoDe(u);
  if (!info) return plano;
  // Cargo com Core (equipe e parceiro a partir do Pleno): limites do Core. Os outros: Essencial, ou o plano que a pessoa pagou.
  if (info.nivel === 'core') return 'core';
  return plano === 'gratuito' ? info.nivel : plano;
};

/** Formato devolvido para o frontend (nunca inclui senha nem segredo do 2FA). */
exports.toPublic = (u, produtos = []) => {
  const dona = exports.ehProprietario(u);
  const cargo = cargos.cargoDe(u);
  const info = cargos.infoDe(u);
  const daNF = dona || Boolean(info?.equipe);
  const ativo = planoAtivo(u);
  const comPlano = ativo && exports.PLANOS_COM_PRODUTOS.includes(u.plano);
  const doPlano = dona || comPlano ? exports.PRODUTOS_NEURAFLOW : [];
  // Produtos: comprados + do plano + os que o cargo dá de graça (colaborador: só a NeuraWave)
  const todos = [...new Set([...produtos, ...doPlano, ...(info?.produtos || [])])];
  // Nível que vale para limites e recursos: o maior entre plano e cargo; Essencial para produto avulso
  const nivelPlano = comPlano ? (u.plano === 'essencial' ? 'essencial' : 'core') : null;
  let nivel = null;
  if (dona) nivel = 'proprietario';
  else if (nivelPlano === 'core' || info?.nivel === 'core') nivel = 'core';
  else if (nivelPlano || info?.nivel) nivel = 'essencial';
  else if (todos.some((p) => exports.PRODUTOS_NEURAFLOW.includes(p))) nivel = 'essencial';
  const emTeste = !dona && !cargo && ativo && u.plano === exports.PLANO_TESTE;
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    foto: u.foto_url,
    role: exports.papel(u),
    emailVerificado: u.email_verificado,
    // Conta da NF que ainda não confirmou o e-mail: o acesso da equipe só abre depois de confirmar
    confirmarParaLiberar: cargos.faltaConfirmar(u),
    plano: daNF ? exports.PLANO_MAXIMO : u.plano,
    planoExpiraEm: daNF ? null : u.plano_expira_em,
    produtos: todos,
    nivel,
    // Conta da NF (OWNER_EMAILS ou equipe): produtos de graça, sem teste nem compra
    proprietario: daNF,
    // Cargo na NF (equipe, parceiro ou colaborador) e o que ele libera no painel (null = cliente)
    equipe: cargo ? { cargo, nome: info.nome, daEquipe: info.equipe, permissoes: info.permissoes } : null,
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
