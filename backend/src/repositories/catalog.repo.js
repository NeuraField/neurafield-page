/** Consultas SQL do catálogo (planos e produtos). */
const db = require('../db');
const env = require('../config/env');

/** Preço anual = 12 mensalidades com o desconto fixo do plano anual (DESCONTO_ANUAL, padrão 17%). */
const anualDe = (mensal) => Math.round(mensal * 12 * (1 - env.DESCONTO_ANUAL / 100));
exports.anualDe = anualDe;

const planToPublic = (p) => ({
  id: p.id, slug: p.slug, nome: p.nome, descricao: p.descricao,
  precoMensal: p.preco_mensal_centavos, precoAnual: p.preco_anual_centavos,
  recursos: p.recursos, destaque: p.destaque,
});

const productToPublic = (p) => ({
  id: p.id, slug: p.slug, nome: p.nome, descricao: p.descricao, categoria: p.categoria,
  preco: p.preco_centavos, recorrencia: p.recorrencia, destaque: p.destaque,
});

exports.listPlans = async () =>
  (await db.query('SELECT * FROM plans WHERE ativo ORDER BY ordem, nome')).rows.map(planToPublic);

/**
 * @param {{ categoria?: string, avulsos?: boolean }} filtro
 *   avulsos=true  → só pacotes de compra única (página de Planos)
 *   avulsos=false → só produtos recorrentes (NeuraPlace)
 */
exports.listProducts = async ({ categoria, avulsos } = {}) => {
  const where = ['ativo'];
  const params = [];
  if (categoria) { params.push(categoria); where.push(`categoria = $${params.length}`); }
  if (avulsos === true) where.push(`recorrencia = 'unico'`);
  if (avulsos === false) where.push(`recorrencia <> 'unico'`);
  const { rows } = await db.query(
    `SELECT * FROM products WHERE ${where.join(' AND ')} ORDER BY destaque DESC, created_at, nome`, params);
  return rows.map(productToPublic);
};

exports.findProductBySlug = async (slug) =>
  (await db.query('SELECT * FROM products WHERE slug = $1 AND ativo', [slug])).rows[0] || null;

exports.findPlanBySlug = async (slug) =>
  (await db.query('SELECT * FROM plans WHERE slug = $1 AND ativo', [slug])).rows[0] || null;

exports.productToPublic = productToPublic;
exports.planToPublic = planToPublic;

// ─── Administração (só papel admin) ─────────────────────────

/** "Pacote de Suporte Pro!" → "pacote-de-suporte-pro" */
const slugify = (texto, max) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max - 4) || 'item';

/** Gera um slug que ainda não existe na tabela (inclusive entre os excluídos). */
async function slugLivre(tabela, nome, max) {
  const base = slugify(nome, max);
  const { rows } = await db.query(`SELECT slug FROM ${tabela} WHERE slug = $1 OR slug LIKE $2`, [base, `${base}-%`]);
  const usados = new Set(rows.map((r) => r.slug));
  if (!usados.has(base)) return base;
  let n = 2;
  while (usados.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** Monta "coluna = $n" só com os campos enviados. */
function setClause(dados, mapa) {
  const sets = [];
  const params = [];
  for (const [campo, coluna] of Object.entries(mapa)) {
    if (dados[campo] === undefined) continue;
    params.push(coluna === 'recursos' ? JSON.stringify(dados[campo]) : dados[campo]);
    sets.push(`${coluna} = $${params.length}${coluna === 'recursos' ? '::jsonb' : ''}`);
  }
  return { sets, params };
}

const PRODUTO_COLS = { nome: 'nome', descricao: 'descricao', categoria: 'categoria', preco: 'preco_centavos',
  recorrencia: 'recorrencia', destaque: 'destaque' };
const PLANO_COLS = { nome: 'nome', descricao: 'descricao', precoMensal: 'preco_mensal_centavos',
  precoAnual: 'preco_anual_centavos', recursos: 'recursos', destaque: 'destaque' };

exports.createProduct = async (d) => {
  const slug = await slugLivre('products', d.nome, 60);
  const { rows } = await db.query(
    `INSERT INTO products (slug, nome, descricao, categoria, preco_centavos, recorrencia, destaque)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [slug, d.nome, d.descricao ?? null, d.categoria, d.preco, d.recorrencia, d.destaque]);
  return productToPublic(rows[0]);
};

exports.updateProduct = async (slug, d) => {
  const { sets, params } = setClause(d, PRODUTO_COLS);
  params.push(slug);
  const { rows } = await db.query(
    `UPDATE products SET ${sets.join(', ')}, updated_at = now() WHERE slug = $${params.length} AND ativo RETURNING *`, params);
  return rows[0] ? productToPublic(rows[0]) : null;
};

/** Exclusão lógica: some do catálogo, mas pedidos antigos continuam apontando para ele. */
exports.deactivateProduct = async (slug) =>
  (await db.query('UPDATE products SET ativo = false, updated_at = now() WHERE slug = $1 AND ativo', [slug])).rowCount > 0;

exports.createPlan = async (d) => {
  const slug = await slugLivre('plans', d.nome, 40);
  const { rows } = await db.query(
    `INSERT INTO plans (slug, nome, descricao, preco_mensal_centavos, preco_anual_centavos, recursos, destaque, ordem)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, (SELECT COALESCE(MAX(ordem), 0) + 1 FROM plans)) RETURNING *`,
    [slug, d.nome, d.descricao ?? null, d.precoMensal, anualDe(d.precoMensal), JSON.stringify(d.recursos), d.destaque]);
  return planToPublic(rows[0]);
};

exports.updatePlan = async (slug, d) => {
  // O preço anual nunca vem de fora: acompanha o mensal
  const { precoAnual: _ignorado, ...resto } = d;
  const dados = resto.precoMensal === undefined ? resto : { ...resto, precoAnual: anualDe(resto.precoMensal) };
  const { sets, params } = setClause(dados, PLANO_COLS);
  params.push(slug);
  const { rows } = await db.query(
    `UPDATE plans SET ${sets.join(', ')}, updated_at = now() WHERE slug = $${params.length} AND ativo RETURNING *`, params);
  return rows[0] ? planToPublic(rows[0]) : null;
};

exports.deactivatePlan = async (slug) =>
  (await db.query('UPDATE plans SET ativo = false, updated_at = now() WHERE slug = $1 AND ativo', [slug])).rowCount > 0;
