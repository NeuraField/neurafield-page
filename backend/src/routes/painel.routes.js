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
const s = require('../validators/schemas');
const { autenticar, exigirPermissao } = require('../middlewares/auth');
const cargos = require('../config/cargos');
const parcerias = require('../services/parcerias.service');
const depoimentos = require('../services/depoimentos.service');
const indicacoes = require('../services/indicacoes.service');
const a = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

// Qualquer cargo com acesso ao painel entra; cada rota pede a sua permissão (src/config/cargos.js)
router.use(autenticar, exigirPermissao());
const fin = exigirPermissao('financeiro');

const CATEGORIAS = ['ia', 'infraestrutura', 'ferramentas', 'marketing', 'pessoas', 'impostos', 'outros'];
const mesesAtras = (n) => {
  const d = new Date(); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); d.setUTCMonth(d.getUTCMonth() - n);
  return d;
};
const chaveMes = (d) => new Date(d).toISOString().slice(0, 7);

router.get('/', fin, a(async (req, res) => {
  const meses = Math.min(Math.max(Number(req.query.meses) || 12, 1), 36);
  const inicio = mesesAtras(meses - 1);
  const listaMeses = Array.from({ length: meses }, (_, i) => chaveMes(mesesAtras(meses - 1 - i)));

  const [clientes, produtos, receita, despesas, tickets, comissoes] = await Promise.all([
    db.query('SELECT id, nome, email, email_verificado, cargo, parceiro_nivel, plano, plano_expira_em, created_at, ativo FROM users'),
    db.query(`SELECT up.user_id, p.slug FROM user_products up JOIN products p ON p.id = up.product_id
              WHERE up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now())`),
    db.query(`SELECT to_char(date_trunc('month', pago_em), 'YYYY-MM') AS mes, sum(total_centavos)::bigint AS total,
                     count(*)::int AS pedidos
              FROM orders WHERE status = 'pago' AND pago_em >= $1 GROUP BY 1`, [inicio]),
    db.query('SELECT * FROM expenses WHERE mes <= now() ORDER BY mes DESC, created_at DESC'),
    db.query(`SELECT status, count(*)::int AS n FROM support_tickets GROUP BY status`),
    indicacoes.comoDespesas(),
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
    porNivel[pub.proprietario ? 'proprietario' : pub.teste ? 'teste' : (pub.nivel || 'sem_plano')] += 1;
    for (const p of pub.produtos) if (p in porProduto && !pub.proprietario) porProduto[p] += 1;
    const m = chaveMes(u.created_at);
    if (m in novosPorMes) novosPorMes[m] += 1;
  }

  // Receita recorrente estimada (MRR): planos ativos + produtos avulsos ativos. Dono, equipe e parceiros não pagam.
  const SO_CLIENTES = 'u.ativo AND u.cargo IS NULL AND lower(u.email) <> ALL($1::text[])';
  const donos = [...env.ADMIN_EMAILS, ...env.OWNER_EMAILS];
  const { rows: mrr } = await db.query(`
    SELECT COALESCE(sum(p.preco_mensal_centavos), 0)::bigint AS planos FROM users u JOIN plans p ON p.slug = u.plano
    WHERE ${SO_CLIENTES} AND u.plano <> 'gratuito' AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now())`, [donos]);
  const { rows: mrrProd } = await db.query(`
    SELECT COALESCE(sum(pr.preco_centavos), 0)::bigint AS produtos FROM user_products up JOIN products pr ON pr.id = up.product_id
      JOIN users u ON u.id = up.user_id
    WHERE ${SO_CLIENTES} AND up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now()) AND pr.recorrencia = 'mensal'`,
  [donos]);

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

  // Despesas lançadas (recorrentes repetem todo mês a partir do mês de início) e comissões pagas
  const despPorMes = Object.fromEntries(listaMeses.map((m) => [m, 0]));
  for (const d of [...despesas.rows, ...comissoes]) {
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

// ─── Clientes: quem está em teste primeiro (é quem mais precisa de um contato) ───
const POR_PAGINA = 25;
const EM_TESTE = "u.plano = 'teste' AND u.plano_expira_em > now()";
const COM_PLANO = "u.plano NOT IN ('gratuito', 'teste') AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now())";
const FILTROS = {
  todos: 'true', teste: EM_TESTE, plano: COM_PLANO,
  teste_acabou: "u.teste_usado_em IS NOT NULL AND NOT (u.plano <> 'gratuito' AND (u.plano_expira_em IS NULL OR u.plano_expira_em > now()))",
};
const consultaClientes = z.object({
  busca: z.string().trim().max(120).default(''),
  filtro: z.enum(Object.keys(FILTROS)).default('todos'),
  pagina: z.coerce.number().int().min(1).max(10_000).default(1),
});

router.get('/clientes', exigirPermissao('usuarios'), validar(consultaClientes, 'query'), a(async (req, res) => {
  const { busca, filtro, pagina } = req.valid.query;
  const { rows } = await db.query(
    `SELECT u.id, u.nome, u.email, u.email_verificado, u.cargo, u.parceiro_nivel, u.plano, u.plano_expira_em, u.teste_usado_em,
            u.created_at, u.ultimo_login_em, u.origem, (count(*) OVER ())::int AS total,
            ARRAY(SELECT p.slug FROM user_products up JOIN products p ON p.id = up.product_id
                  WHERE up.user_id = u.id AND up.status = 'ativo' AND (up.expira_em IS NULL OR up.expira_em > now())) AS comprados
     FROM users u
     WHERE u.ativo AND ${FILTROS[filtro]}
       AND ($1 = '' OR strpos(lower(u.nome), lower($1)) > 0 OR strpos(u.email, lower($1)) > 0 OR u.origem = lower($1))
     ORDER BY (${EM_TESTE}) DESC, CASE WHEN ${EM_TESTE} THEN u.plano_expira_em END, u.created_at DESC
     LIMIT ${POR_PAGINA} OFFSET $2`, [busca, (pagina - 1) * POR_PAGINA]);
  res.json({
    total: rows[0]?.total || 0, pagina, porPagina: POR_PAGINA,
    itens: rows.map((u) => {
      const p = users.toPublic(u, u.comprados);
      return { id: u.id, nome: u.nome, email: u.email, emailVerificado: u.email_verificado, plano: u.plano,
        nivel: p.nivel, produtos: p.produtos, equipe: p.equipe?.nome || null, testeTerminaEm: p.teste?.expiraEm || null,
        testeUsado: p.testeUsado, acesso: p.temAcessoManager, expiraEm: p.planoExpiraEm, criadoEm: u.created_at,
        ultimoLogin: u.ultimo_login_em, origem: u.origem };
    }),
  });
}));

// ─── NeuraMetrics: recorrência, churn, coortes, por produto e Mercado Pago ───
router.get('/metricas', fin, a(async (req, res) => {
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

router.get('/despesas', fin, a(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM expenses ORDER BY mes DESC, created_at DESC LIMIT 500');
  res.json(rows.map((d) => ({ id: d.id, descricao: d.descricao, categoria: d.categoria, valor: d.valor_centavos,
    mes: chaveMes(d.mes), recorrente: d.recorrente })));
}));

router.post('/despesas', fin, validar(despesa), a(async (req, res) => {
  const d = req.body;
  const { rows } = await db.query(
    `INSERT INTO expenses (descricao, categoria, valor_centavos, mes, recorrente, created_by)
     VALUES ($1, $2, $3, $4::date, $5, $6) RETURNING id`,
    [d.descricao, d.categoria, d.valor, `${d.mes}-01`, d.recorrente, req.user.id]);
  res.status(201).json({ id: rows[0].id });
}));

router.delete('/despesas/:id', fin, validar(z.object({ id: z.string().uuid() }), 'params'), a(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM expenses WHERE id = $1', [req.params.id]);
  if (!rowCount) throw new AppError('Despesa não encontrada.', 404);
  res.json({ removida: true });
}));

// ─── Suporte ────────────────────────────────────────────────
router.get('/suporte', exigirPermissao('suporte'), a(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, conversa_id, tipo, email, resumo, status, created_at, updated_at FROM support_tickets
     ORDER BY (status = 'aberto') DESC, updated_at DESC LIMIT 200`);
  res.json(rows.map((t) => ({ id: t.id, conversaId: t.conversa_id, tipo: t.tipo, email: t.email, resumo: t.resumo,
    status: t.status, criadoEm: t.created_at, atualizadoEm: t.updated_at })));
}));

router.patch('/suporte/:id', exigirPermissao('suporte'), validar(z.object({ status: z.enum(['aberto', 'respondido', 'fechado']) })), a(async (req, res) => {
  const { rowCount } = await db.query('UPDATE support_tickets SET status = $2 WHERE id = $1', [req.params.id, req.body.status]);
  if (!rowCount) throw new AppError('Chamado não encontrado.', 404);
  res.json({ ok: true });
}));

// ─── Parcerias (formulário do NeuraPartners) ────────────────
router.get('/parceiros', exigirPermissao('parceiros'), a(async (req, res) => {
  res.json(await parcerias.listar());
}));

router.patch('/parceiros/:id', exigirPermissao('parceiros'), validar(z.object({ id: z.string().uuid() }), 'params'),
  validar(z.object({ status: z.enum(parcerias.STATUS) })), a(async (req, res) => {
    if (!(await parcerias.mudarStatus(req.params.id, req.body.status))) throw new AppError('Pedido não encontrado.', 404);
    res.json({ ok: true });
  }));

// O que aparece da empresa no NeuraPartners (logo, frase e link) e se está no ar
router.put('/parceiros/:id/destaque', exigirPermissao('parceiros'), validar(z.object({ id: z.string().uuid() }), 'params'),
  validar(s.destaqueParceiro), a(async (req, res) => {
    res.json(await parcerias.salvarDestaque(req.params.id, req.body));
  }));

// ─── Depoimentos (aprovar antes de aparecer no site) ─────────
router.get('/depoimentos', exigirPermissao('suporte'), a(async (req, res) => {
  res.json(await depoimentos.listar());
}));

router.patch('/depoimentos/:id', exigirPermissao('suporte'), validar(z.object({ id: z.string().uuid() }), 'params'),
  validar(z.object({ status: z.enum(depoimentos.STATUS) })), a(async (req, res) => {
    if (!(await depoimentos.mudarStatus(req.params.id, req.body.status))) throw new AppError('Depoimento não encontrado.', 404);
    res.json({ ok: true });
  }));

// ─── Comissões de quem indica clientes ──────────────────────
router.get('/comissoes', fin, a(async (req, res) => { res.json(await indicacoes.painel()); }));

router.patch('/comissoes', fin, validar(z.object({ ids: z.array(z.string().uuid()).min(1).max(1000), paga: z.boolean() }).strict()),
  a(async (req, res) => {
    await indicacoes.marcar(req.body.ids, req.body.paga, req.user.id);
    res.json({ ok: true });
  }));

// ─── Equipe: cargos e porcentagem de comissão (só quem tem a permissão "equipe", ou seja, o dono) ───
const equipe = exigirPermissao('equipe');

router.put('/comissoes/pessoas/:id', equipe, validar(z.object({ id: z.string().uuid() }), 'params'),
  validar(z.object({ percentual: z.number().int() }).strict()), a(async (req, res) => {
    await indicacoes.mudarPercentual(req.params.id, req.body.percentual);
    res.json({ ok: true });
  }));

router.get('/equipe', equipe, a(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, nome, email, email_verificado, cargo, role, two_factor_ativo, ultimo_login_em FROM users
     WHERE ativo AND (cargo IS NOT NULL OR lower(email) = ANY($1)) ORDER BY nome`, [env.ADMIN_EMAILS]);
  res.json({
    membros: rows.filter((u) => cargos.cargoDe(u)).map((u) => ({ id: u.id, nome: u.nome, email: u.email, cargo: cargos.cargoDe(u),
      doisFatores: u.two_factor_ativo, ultimoLogin: u.ultimo_login_em })),
    cargos: Object.entries(cargos.CARGOS).map(([id, c]) => ({ id, ...c, atribuivel: id !== 'dono' })),
    permissoes: cargos.PERMISSOES,
  });
}));

/** Dá ou troca o cargo de uma conta que já existe (pelo e-mail). O dono só muda pela variável ADMIN_EMAILS. */
router.put('/equipe', equipe, validar(z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  cargo: z.enum(cargos.CARGOS_ATRIBUIVEIS, { error: 'Cargo inválido' }),
})), a(async (req, res) => {
  const alvo = await users.findByEmail(req.body.email);
  if (!alvo) throw new AppError('Não há conta com esse e-mail. A pessoa precisa criar a conta primeiro.', 404, 'email');
  if (cargos.cargoDe(alvo) === 'dono') throw new AppError('O dono é definido no servidor (ADMIN_EMAILS), não pelo site.', 409);
  // Sem confirmação não dá para saber se a conta é mesmo da pessoa: outro pode ter se cadastrado com o e-mail dela
  if (!alvo.email_verificado) throw new AppError('Essa pessoa ainda não confirmou o e-mail. Peça para ela confirmar e tente de novo.', 409, 'email');
  await db.query('UPDATE users SET cargo = $2 WHERE id = $1', [alvo.id, req.body.cargo]);
  require('../services/seguranca.service').registrar(alvo.id, 'cargo_alterado', req).catch(() => {});
  if (req.body.cargo === 'parceiro') await indicacoes.atualizarNiveis(alvo.id);   // o que a pessoa já vendeu conta
  res.json({ ok: true });
}));

router.delete('/equipe/:id', equipe, validar(z.object({ id: z.string().uuid() }), 'params'), a(async (req, res) => {
  const alvo = await users.findById(req.params.id);
  if (!alvo) throw new AppError('Conta não encontrada.', 404);
  if (cargos.cargoDe(alvo) === 'dono') throw new AppError('O dono é definido no servidor (ADMIN_EMAILS), não pelo site.', 409);
  await db.query('UPDATE users SET cargo = NULL WHERE id = $1', [alvo.id]);
  require('../services/seguranca.service').registrar(alvo.id, 'cargo_removido', req).catch(() => {});
  res.json({ ok: true });
}));

module.exports = router;
