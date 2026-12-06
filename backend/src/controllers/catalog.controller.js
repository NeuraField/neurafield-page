/** Catálogo público: planos e produtos. */
const catalog = require('../repositories/catalog.repo');
const AppError = require('../utils/AppError');

const CATEGORIAS = ['software', 'servico', 'pacote', 'integracao'];

exports.planos = async (req, res) => {
  res.json({ planos: await catalog.listPlans() });
};

exports.produtos = async (req, res) => {
  const { categoria, avulsos } = req.query;
  if (categoria && !CATEGORIAS.includes(categoria)) throw new AppError('Categoria inválida.');
  const produtos = await catalog.listProducts({
    categoria,
    avulsos: avulsos === undefined ? undefined : avulsos === 'true',
  });
  res.json({ produtos });
};

exports.produto = async (req, res) => {
  const p = await catalog.findProductBySlug(req.params.slug);
  if (!p) throw new AppError('Produto não encontrado.', 404);
  res.json({ produto: catalog.productToPublic(p) });
};
