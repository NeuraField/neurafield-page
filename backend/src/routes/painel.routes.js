/**
 * Painel interno da NF (privado): clientes, produtos, receita, consumo de IA, despesas e suporte.
 * Só administradores (ADMIN_EMAILS); em produção também exige a verificação em duas etapas ligada.
 */
const router = require('express').Router();
const { z } = require('zod');
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const neuraflow = require('../services/neuraflow.service');
const metricas = require('../services/metricas.service');
const validar = require('../middlewares/validate');
const { autenticar, exigirAdminSeguro } = require('../middlewares/auth');
const a = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

router.use(autenticar, exigirAdminSeguro);

const CATEGORIAS = ['ia', 'infraestrutura', 'ferramentas', 'marketing', 'pessoas', 'impostos', 'outros'];
const mesesAtras = (n) => {
  const d = new Date(); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); d.setUTCMonth(d.getUTCMonth() - n);
  return d;
};
const chaveMes = (d) => new Date(d).toISOString().slice(0, 7);

router.get('/', a(async (req, res) => {
  const meses = Math.min(Math.max(Number(req.query.meses) || 12, 1), 36);
  const inicio = mesesAtras(meses - 1);
  const listaMeses = Array.from({ length: meses }, (_, i) => chaveMes(mesesAtras(meses - 1 - i)));

  const [clientes, produtos, receita, despesas, tickets] = await Promise.all([
    db.query('SELECT id, nome, email, plano, plano_expira_em, created_at, ativo FROM users'),
    db.query(`SELECT up.user_id, p.slug FROM user_products up JOIN products p ON p.id = up.product_id
              WHERE up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now())`),
    db.query(`SELECT to_char(date_trunc('month', pago_em), 'YYYY-MM') AS mes, sum(total_centavos)::bigint AS total,
                     count(*)::int AS pedidos
              FROM orders WHERE status = 'pago' AND pago_em >= $1 GROUP BY 1`, [inicio]),
    db.query('SELECT * FROM expenses WHERE mes <= now() ORDER BY mes DESC, created_at DESC'),
    db.query(`SELECT status, count(*)::int AS n FROM support_tickets GROUP BY status`),
  ]);

  // Clientes: por nível (plano efetivo) e por produto
  const slugsPor = new Map();
  for (const r of produtos.rows) slugsPor.set(r.user_id, [...(slugsPor.get(r.user_id) || []), r.slug]);
  const porNivel = { core: 0, essencial: 0, teste: 0, sem_plano: 0, proprietario: 0 };
  const porProduto = Object.fromEntries(users.PRODUTOS_NEURAFLOW.map((p) => [p, 0]));
  const novosPorMes = Object.fromEntries(listaMeses.map((m) => [m, 0]));
  const ativos = clientes.rows.filter((u) => u.ativo);
  const porId = new Map(ativos.map((u) => [u.id, u]));
  for (const u of ativos) {
    const pub = users.toPublic(u, slugsPor.get(u.id) || []);
    porNivel[pub.teste ? 'teste' : (pub.nivel || 'sem_plano')] += 1;
    for (const p of pub.produtos) if (p in porProduto && !pub.proprietario) porProduto[p] += 1;
    const m = chaveMes(u.created_at);
    if (m in novosPorMes) novosPorMes[m] += 1;
  }

  // Receita recorrente estimada (MRR): planos ativos + produtos avulsos ativos
  const { rows: mrr } = await db.query(`
    SELECT COALESCE(sum(p.preco_mensal_centavos), 0)::bigint AS planos FROM users u JOIN plans p ON p.slug = u.plano
    WHERE u.ativo AND u.plano <> 'gratuito' AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now())`);
  const { rows: mrrProd } = await db.query(`
    SELECT COALESCE(sum(pr.preco_centavos), 0)::bigint AS produtos FROM user_products up JOIN products pr ON pr.id = up.product_id
    WHERE up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now()) AND pr.recorrencia = 'mensal'`);

  // Consumo de IA (neura-api) e custo estimado
  let ia = { por_mes: [], maiores_do_mes: [], creditos_por_usd: 250, indisponivel: false };
  try {
    ia = await neuraflow.chamar('GET', `/v1/admin/consumo?meses=${meses}`);
  } catch (err) {
    ia.indisponivel = err.message;
  }
  const usd = (creditos) => creditos / (ia.creditos_por_usd || 250);
  const iaPorMes = Object.fromEntries(listaMeses.map((m) => [m, { creditos: 0, custoCentavos: 0 }]));
  for (const l of ia.por_mes) {
    if (!iaPorMes[l.mes]) continue;
    iaPorMes[l.mes].creditos += l.creditos;
    iaPorMes[l.mes].custoCentavos += Math.round(usd(l.creditos) * env.COTACAO_DOLAR * 100);
  }

  // Despesas lançadas (recorrentes repetem todo mês a partir do mês de início)
  const despPorMes = Object.fromEntries(listaMeses.map((m) => [m, 0]));
  for (const d of despesas.rows) {
    const m0 = chaveMes(d.mes);
    for (const m of listaMeses) if ((d.recorrente && m >= m0) || m === m0) despPorMes[m] += d.valor_centavos;
  }
  const recPorMes = Object.fromEntries(receita.rows.map((r) => [r.mes, Number(r.total)]));

  const serie = listaMeses.map((m) => {
    const rec = recPorMes[m] || 0;
    const custoIa = iaPorMes[m].custoCentavos;
    return { mes: m, receita: rec, despesas: despPorMes[m], custoIa, lucro: rec - despPorMes[m] - custoIa,
      creditosIa: Math.round(iaPorMes[m].creditos), novosClientes: novosPorMes[m] };
  });
  const anoAtual = String(new Date().getUTCFullYear());
  const doAno = serie.filter((s) => s.mes.startsWith(anoAtual));
  const soma = (lista, k) => lista.reduce((t, s) => t + s[k], 0);

  res.json({
    geradoEm: new Date().toISOString(),
    clientes: { total: ativos.length, porNivel, porProduto },
    receita: { mrr: Number(mrr[0].planos) + Number(mrrProd[0].produtos),
      ano: { receita: soma(doAno, 'receita'), despesas: soma(doAno, 'despesas'), custoIa: soma(doAno, 'custoIa'),
        lucro: soma(doAno, 'lucro') } },
    serie,
    ia: {
      indisponivel: ia.indisponivel || false, cotacaoDolar: env.COTACAO_DOLAR,
      porProdutoNoMes: ia.por_mes.filter((l) => l.mes === ia.mes),
      maioresDoMes: (ia.maiores_do_mes || []).map((m) => ({ ...m, nome: porId.get(m.user_id)?.nome || '—',
        email: porId.get(m.user_id)?.email || '—', custoCentavos: Math.round(usd(m.creditos) * env.COTACAO_DOLAR * 100) })),
    },
    suporte: Object.fromEntries(tickets.rows.map((t) => [t.status, t.n])),
  });
}));

// ─── NeuraMetrics: recorrência, churn, coortes, por produto e Mercado Pago ───
router.get('/metricas', a(async (req, res) => {
  const meses = Math.min(Math.max(Number(req.query.meses) || 12, 2), 36);
  res.json(await metricas.montar(meses));
}));

// ─── Despesas ───────────────────────────────────────────────
const despesa = z.object({
  descricao: z.string().trim().min(2, 'Descrição curta demais').max(160),
  categoria: z.enum(CATEGORIAS, { error: 'Categoria inválida' }),
  valor: z.number().int().min(0).max(1_000_000_000),
  mes: z.string().regex(/^\d{4}-\d{2}$/, 'Use AAAA-MM'),
  recorrente: z.boolean().default(false),
}).strict();

router.get('/despesas', a(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM expenses ORDER BY mes DESC, created_at DESC LIMIT 500');
  res.json(rows.map((d) => ({ id: d.id, descricao: d.descricao, categoria: d.categoria, valor: d.valor_centavos,
    mes: chaveMes(d.mes), recorrente: d.recorrente })));
}));

router.post('/despesas', validar(despesa), a(async (req, res) => {
  const d = req.body;
  const { rows } = await db.query(
    `INSERT INTO expenses (descricao, categoria, valor_centavos, mes, recorrente, created_by)
     VALUES ($1, $2, $3, $4::date, $5, $6) RETURNING id`,
    [d.descricao, d.categoria, d.valor, `${d.mes}-01`, d.recorrente, req.user.id]);
  res.status(201).json({ id: rows[0].id });
}));

router.delete('/despesas/:id', validar(z.object({ id: z.string().uuid() }), 'params'), a(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM expenses WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new AppError('Despesa não encontrada.', 404);
  res.json({ removida: true });
}));

// ─── Suporte ────────────────────────────────────────────────
router.get('/suporte', a(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, conversa_id, email, resumo, status, created_at, updated_at FROM support_tickets
     ORDER BY (status = 'aberto') DESC, updated_at DESC LIMIT 200`);
  res.json(rows.map((t) => ({ id: t.id, conversaId: t.conversa_id, email: t.email, resumo: t.resumo,
    status: t.status, criadoEm: t.created_at, atualizadoEm: t.updated_at })));
}));

router.patch('/suporte/:id', validar(z.object({ status: z.enum(['aberto', 'respondido', 'fechado']) })), a(async (req, res) => {
  const { rowCount } = await db.query('UPDATE support_tickets SET status = $2 WHERE id = $1', [req.params.id, req.body.status]);
  if (!rowCount) throw new AppError('Chamado não encontrado.', 404);
  res.json({ ok: true });
}));

module.exports = router;
