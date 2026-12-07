/** NeuraManager: resumo dos produtos e plano do usuário. */
const db = require('../db');
const users = require('../repositories/users.repo');

exports.resumo = async (req, res) => {
  const { rows: produtos } = await db.query(
    `SELECT p.slug, p.nome, p.categoria, up.status, up.expira_em, up.created_at
     FROM user_products up JOIN products p ON p.id = up.product_id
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
    })),
    atividade: atividade.map((o) => ({
      pedidoId: o.id, status: o.status, total: o.total_centavos, data: o.pago_em || o.created_at,
    })),
  });
};
