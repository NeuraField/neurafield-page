/** NeuraManager: resumo dos produtos e plano do usuário. */
const db = require('../db');
const users = require('../repositories/users.repo');
const ativacao = require('../services/ativacao.service');
const AppError = require('../utils/AppError');

/** O usuário tem este produto? (a conta da NeuraField tem todos os da NeuraFlow) */
function confereProduto(req, slug) {
  const produtos = users.toPublic(req.user, req.produtos).produtos;
  if (!produtos.includes(slug)) throw new AppError('Este produto não está liberado na sua conta.', 403);
}

exports.lerConfig = async (req, res) => {
  const { slug } = req.valid.params;
  confereProduto(req, slug);
  res.json(await ativacao.ler(req.user.id, slug));
};

exports.salvarConfig = async (req, res) => {
  const { slug } = req.valid.params;
  confereProduto(req, slug);
  const dados = { config: req.body.config, ativacao: req.body.ativacao && ativacao.validar(slug, req.body.ativacao) };
  if (req.body.ativacao && !ativacao.exige(slug)) throw new AppError('Este produto não usa conta gerenciada.', 422);
  res.json(await ativacao.salvarConfig(req.user.id, slug, dados));
};

exports.resumo = async (req, res) => {
  const { rows: produtos } = await db.query(
    `SELECT p.slug, p.nome, p.categoria, up.status, up.expira_em, up.created_at, ps.ativacao
     FROM user_products up JOIN products p ON p.id = up.product_id
     LEFT JOIN product_settings ps ON ps.user_id = up.user_id AND ps.produto = p.slug
     WHERE up.user_id = $1 ORDER BY up.created_at DESC`, [req.user.id]);

  const { rows: atividade } = await db.query(
    `SELECT id, status, total_centavos, pago_em, created_at FROM orders
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`, [req.user.id]);

  const { rows: [chaves] } = await db.query(
    'SELECT count(*)::int AS total FROM api_keys WHERE user_id = $1 AND revogada_em IS NULL', [req.user.id]);

  const dona = users.ehProprietario(req.user);
  res.json({
    plano: dona ? { slug: users.PLANO_MAXIMO, expiraEm: null } : { slug: req.user.plano, expiraEm: req.user.plano_expira_em },
    estatisticas: {
      produtosAtivos: produtos.filter((p) => p.status === 'ativo').length,
      apiKeys: chaves.total,
      pedidos: atividade.length,
    },
    produtos: produtos.map((p) => ({
      slug: p.slug, nome: p.nome, categoria: p.categoria, status: p.status, expiraEm: p.expira_em, desde: p.created_at,
      ativacao: p.ativacao || null,
    })),
    atividade: atividade.map((o) => ({
      pedidoId: o.id, status: o.status, total: o.total_centavos, data: o.pago_em || o.created_at,
    })),
  });
};
