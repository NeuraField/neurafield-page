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

// ─── Administração ──────────────────────────────────────────
const naoAchou = (oque) => new AppError(`${oque} não encontrado.`, 404);

exports.criarProduto = async (req, res) => {
  res.status(201).json({ produto: await catalog.createProduct(req.body) });
};

exports.editarProduto = async (req, res) => {
  const produto = await catalog.updateProduct(req.valid.params.slug, req.body);
  if (!produto) throw naoAchou('Produto');
  res.json({ produto });
};

exports.excluirProduto = async (req, res) => {
  if (!(await catalog.deactivateProduct(req.valid.params.slug))) throw naoAchou('Produto');
  res.status(204).end();
};

exports.criarPlano = async (req, res) => {
  res.status(201).json({ plano: await catalog.createPlan(req.body) });
};

exports.editarPlano = async (req, res) => {
  const plano = await catalog.updatePlan(req.valid.params.slug, req.body);
  if (!plano) throw naoAchou('Plano');
  res.json({ plano });
};

exports.excluirPlano = async (req, res) => {
  if (!(await catalog.deactivatePlan(req.valid.params.slug))) throw naoAchou('Plano');
  res.status(204).end();
};
