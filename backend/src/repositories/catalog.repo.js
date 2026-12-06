/** Consultas SQL do catálogo (planos e produtos). */
const db = require('../db');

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
