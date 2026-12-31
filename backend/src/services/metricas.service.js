/**
 * Métricas da NF para a NeuraMetrics (GET /nf-painel/metricas).
 *
 * "Cliente pagante no mês" = alguém com acesso pago naquele mês. Cada item pago cobre meses:
 *   mensal → o mês do pagamento; anual → 12 meses a partir dele; único → só o mês do pagamento.
 * Assim quem paga o plano anual continua contando como recorrente o ano todo, e não só no mês em que pagou.
 *
 * A parte de cálculo (`calcularUsuarios`) é pura, sem banco, para dar para testar com números feitos à mão.
 */
const db = require('../db');
const mp = require('./mercadopago.service');
const indicacoes = require('./indicacoes.service');

const CATEGORIAS = ['ia', 'infraestrutura', 'ferramentas', 'marketing', 'pessoas', 'impostos', 'outros'];

/** 'AAAA-MM' de uma data. */
const chaveMes = (d) => new Date(d).toISOString().slice(0, 7);
/** Soma n meses a 'AAAA-MM'. */
function somaMes(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return chaveMes(d);
}
/** Os últimos n meses, do mais antigo ao atual. */
function ultimosMeses(n, hoje = new Date()) {
  const atual = chaveMes(hoje);
  return Array.from({ length: n }, (_, i) => somaMes(atual, i - (n - 1)));
}
const MESES_COBERTOS = { mensal: 1, anual: 12, unico: 1 };

/**
 * @param {{ user_id: string, pago_em: Date|string, order_id: string, order_total: number, itens_total: number,
 *           item_valor: number, ciclo: string, tipo: 'plano'|'produto', slug: string, nome: string }[]} itens
 *   uma linha por item de pedido pago (valor cheio do item; o desconto do pedido é repartido aqui)
 * @param {string[]} meses  os meses mostrados ('AAAA-MM', do mais antigo ao atual)
 * @param {{ created_at: Date|string, pagou: boolean }[]} cadastros  todos os usuários ativos
 */
function calcularUsuarios(itens, meses, cadastros = [], hoje = new Date()) {
  const doMes = new Map();                 // mes → Set(user)
  const doMesItem = new Map();             // `${slug}|${mes}` → Set(user)
  const mrrDoMes = new Map();              // mes → centavos
  const mrrContado = new Set();            // `${user}|${slug}|${mes}`: o mesmo item conta uma vez por mês no MRR
  const infoItem = new Map();              // slug → { nome, tipo }
  const primeiro = new Map();              // user → primeiro mês pago
  const mesHoje = chaveMes(hoje);

  const add = (mapa, chave, user) => {
    if (!mapa.has(chave)) mapa.set(chave, new Set());
    mapa.get(chave).add(user);
  };
  const cobrir = (it, m, valorMes) => {
    add(doMes, m, it.user_id);
    add(doMesItem, `${it.slug}|${m}`, it.user_id);
    const chave = `${it.user_id}|${it.slug}|${m}`;
    if (valorMes > 0 && !mrrContado.has(chave)) {
      mrrContado.add(chave);
      mrrDoMes.set(m, (mrrDoMes.get(m) || 0) + valorMes);
    }
  };

  for (const it of itens) {
    const valorTotalItens = Number(it.itens_total) || 0;
    const fator = valorTotalItens > 0 ? Number(it.order_total) / valorTotalItens : 1;   // desconto repartido
    const valor = Number(it.item_valor) * fator;
    if (valor <= 0) continue;                                                           // brinde não é cliente pagante
    const ciclo = MESES_COBERTOS[it.ciclo] ? it.ciclo : 'mensal';
    const cobre = MESES_COBERTOS[ciclo];
    const inicio = chaveMes(it.pago_em);
    infoItem.set(it.slug, { nome: it.nome, tipo: it.tipo });
    if (!primeiro.has(it.user_id) || inicio < primeiro.get(it.user_id)) primeiro.set(it.user_id, inicio);
    // MRR: quanto o mês "vale" em receita recorrente (anual dividido por 12; avulso único não é recorrente)
    const valorMes = ciclo === 'unico' ? 0 : valor / cobre;
    for (let i = 0; i < cobre; i += 1) cobrir(it, somaMes(inicio, i), valorMes);
    // O mês atual ainda não acabou: quem pagou dia 20 do mês passado tem acesso até dia 20 deste mês e ainda
    // não precisou renovar. Enquanto o período pago não venceu, continua contando como cliente pagante.
    if (ciclo !== 'unico') {
      const vence = new Date(it.pago_em);
      vence.setUTCMonth(vence.getUTCMonth() + cobre);
      if (vence > hoje && somaMes(inicio, cobre) === mesHoje) cobrir(it, mesHoje, valorMes);
    }
  }

  const vazio = new Set();
  const usuariosDe = (m) => doMes.get(m) || vazio;
  const cadastrosPorMes = new Map();
  const pagaramPorMes = new Map();
  for (const c of cadastros) {
    const m = chaveMes(c.created_at);
    cadastrosPorMes.set(m, (cadastrosPorMes.get(m) || 0) + 1);
    if (c.pagou) pagaramPorMes.set(m, (pagaramPorMes.get(m) || 0) + 1);
  }

  const serie = meses.map((m) => {
    const atual = usuariosDe(m);
    const anterior = usuariosDe(somaMes(m, -1));
    let recorrentes = 0; let novos = 0; let voltaram = 0; let perdidos = 0;
    for (const u of atual) {
      if (anterior.has(u)) recorrentes += 1;
      else if (primeiro.get(u) === m) novos += 1;
      else voltaram += 1;
    }
    for (const u of anterior) if (!atual.has(u)) perdidos += 1;
    const mrr = Math.round(mrrDoMes.get(m) || 0);
    return {
      mes: m, pagantes: atual.size, novos, recorrentes, voltaram, perdidos,
      churn: anterior.size ? perdidos / anterior.size : null,
      mrr, arpu: atual.size ? Math.round(mrr / atual.size) : 0,
      cadastros: cadastrosPorMes.get(m) || 0, cadastrosQuePagaram: pagaramPorMes.get(m) || 0,
    };
  });

  const porItem = [...infoItem.entries()].map(([slug, info]) => ({
    slug, nome: info.nome, tipo: info.tipo,
    serie: meses.map((m) => {
      const atual = doMesItem.get(`${slug}|${m}`) || vazio;
      const anterior = doMesItem.get(`${slug}|${somaMes(m, -1)}`) || vazio;
      let recorrentes = 0;
      for (const u of atual) if (anterior.has(u)) recorrentes += 1;
      return { mes: m, clientes: atual.size, recorrentes };
    }),
  })).sort((a, b) => b.serie.at(-1).clientes - a.serie.at(-1).clientes || a.nome.localeCompare(b.nome));

  // Coortes: dos que pagaram pela 1ª vez no mês X, quantos % ainda pagam 0, 1, 2… meses depois
  const ultimo = meses.at(-1);
  const coortes = meses.map((m) => {
    const grupo = [...primeiro.entries()].filter(([, p]) => p === m).map(([u]) => u);
    const retencao = [];
    for (let i = 0; somaMes(m, i) <= ultimo && i < 12; i += 1) {
      const ativos = usuariosDe(somaMes(m, i));
      retencao.push(grupo.length ? grupo.filter((u) => ativos.has(u)).length / grupo.length : null);
    }
    return { mes: m, tamanho: grupo.length, retencao };
  }).filter((c) => c.tamanho > 0);

  // LTV estimado = quanto um cliente paga por mês ÷ churn médio dos meses com dados
  const churns = serie.map((s) => s.churn).filter((c) => c !== null);
  const churnMedio = churns.length ? churns.reduce((a, b) => a + b, 0) / churns.length : null;
  const atual = serie.at(-1) || { arpu: 0 };
  return {
    serie, porItem, coortes, churnMedio,
    ltvEstimado: churnMedio ? Math.round(atual.arpu / churnMedio) : null,
  };
}

/** Despesas por categoria em cada mês (recorrentes repetem a partir do mês de início). */
function despesasPorCategoria(despesas, meses) {
  return meses.map((m) => {
    const porCategoria = Object.fromEntries(CATEGORIAS.map((c) => [c, 0]));
    for (const d of despesas) {
      const m0 = chaveMes(d.mes);
      if ((d.recorrente && m >= m0) || m === m0) porCategoria[d.categoria] += d.valor_centavos;
    }
    return { mes: m, porCategoria, total: Object.values(porCategoria).reduce((a, b) => a + b, 0) };
  });
}

async function montar(nMeses) {
  const meses = ultimosMeses(nMeses);
  const inicio = `${meses[0]}-01`;

  const [itens, cadastros, pedidos, despesas, assinaturas, logins, comissoes] = await Promise.all([
    db.query(`
      SELECT o.user_id, o.pago_em, o.id AS order_id, o.total_centavos AS order_total,
             sum(oi.preco_unit_centavos * oi.quantidade) OVER (PARTITION BY o.id) AS itens_total,
             oi.preco_unit_centavos * oi.quantidade AS item_valor,
             COALESCE(oi.ciclo, pr.recorrencia, 'mensal') AS ciclo, oi.tipo,
             COALESCE(pl.slug, pr.slug) AS slug, COALESCE(pl.nome, pr.nome, oi.descricao) AS nome
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN plans pl ON pl.id = oi.plan_id
      LEFT JOIN products pr ON pr.id = oi.product_id
      WHERE o.status = 'pago' AND o.pago_em IS NOT NULL`),
    db.query(`SELECT u.created_at, EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.status = 'pago'
                AND o.total_centavos > 0) AS pagou FROM users u WHERE u.ativo`),
    db.query(`
      SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS mes, count(*)::int AS criados,
             count(*) FILTER (WHERE status = 'pago')::int AS pagos,
             count(*) FILTER (WHERE status = 'recusado')::int AS recusados,
             count(*) FILTER (WHERE status = 'reembolsado')::int AS reembolsados,
             COALESCE(sum(total_centavos) FILTER (WHERE status = 'reembolsado'), 0)::bigint AS valor_reembolsado
      FROM orders WHERE created_at >= $1 GROUP BY 1`, [inicio]),
    db.query('SELECT categoria, valor_centavos, mes, recorrente FROM expenses WHERE mes <= now()'),
    db.query(`SELECT status, count(*)::int AS n,
                     to_char(date_trunc('month', cancelada_em), 'YYYY-MM') AS mes_cancelada
              FROM subscriptions GROUP BY status, 3`),
    db.query(`SELECT count(*) FILTER (WHERE ultimo_login_em > now() - interval '30 days')::int AS d30,
                     count(*) FILTER (WHERE ultimo_login_em > now() - interval '7 days')::int AS d7,
                     count(*)::int AS total FROM users WHERE ativo`),
    indicacoes.comoDespesas(),
  ]);

  const usuarios = calcularUsuarios(itens.rows, meses, cadastros.rows);

  const assinaturasPorStatus = { pendente: 0, ativa: 0, pausada: 0, cancelada: 0 };
  const canceladasPorMes = {};
  for (const a of assinaturas.rows) {
    assinaturasPorStatus[a.status] = (assinaturasPorStatus[a.status] || 0) + a.n;
    if (a.mes_cancelada) canceladasPorMes[a.mes_cancelada] = (canceladasPorMes[a.mes_cancelada] || 0) + a.n;
  }
  for (const s of usuarios.serie) s.assinaturasCanceladas = canceladasPorMes[s.mes] || 0;

  const pedidosPorMes = Object.fromEntries(pedidos.rows.map((p) => [p.mes, p]));
  const checkout = meses.map((m) => {
    const p = pedidosPorMes[m] || {};
    return { mes: m, criados: p.criados || 0, pagos: p.pagos || 0, recusados: p.recusados || 0,
      reembolsados: p.reembolsados || 0, valorReembolsado: Number(p.valor_reembolsado || 0) };
  });

  const pagantesAgora = usuarios.serie.at(-1)?.pagantes || 0;
  const l = logins.rows[0];
  return {
    geradoEm: new Date().toISOString(),
    meses,
    usuarios: {
      cadastrados: l.total, ativos7d: l.d7, ativos30d: l.d30, pagantesAgora,
      conversao: l.total ? cadastros.rows.filter((c) => c.pagou).length / l.total : 0,
      churnMedio: usuarios.churnMedio, ltvEstimado: usuarios.ltvEstimado,
      assinaturas: assinaturasPorStatus,
      serie: usuarios.serie, porItem: usuarios.porItem, coortes: usuarios.coortes,
    },
    financeiro: {
      checkout,
      despesasPorCategoria: despesasPorCategoria([...despesas.rows, ...comissoes], meses),   // comissão paga entra em Marketing
      mercadoPago: await recebimentosMercadoPago(meses),
    },
  };
}

// ─── Mercado Pago: o que entrou de verdade, as taxas e por qual meio ───────────
let cacheMp = { chave: '', ate: 0, valor: null };
const CACHE_MP_MS = 10 * 60 * 1000;

async function recebimentosMercadoPago(meses) {
  if (!mp.configurado()) return { indisponivel: 'Mercado Pago ainda não configurado (MP_ACCESS_TOKEN).', serie: [] };
  const chave = meses.join(',');
  if (cacheMp.chave === chave && cacheMp.ate > Date.now()) return cacheMp.valor;
  let valor;
  try {
    const pagamentos = await mp.listarPagamentos(new Date(`${meses[0]}-01T00:00:00Z`));
    valor = { indisponivel: false, serie: resumirPagamentos(pagamentos, meses) };
  } catch (err) {
    valor = { indisponivel: `Não foi possível ler o Mercado Pago agora (${err.message}).`, serie: [] };
  }
  cacheMp = { chave, ate: Date.now() + (valor.indisponivel ? 60_000 : CACHE_MP_MS), valor };
  return valor;
}

/** @param {{ data: string, status: string, bruto: number, taxas: number, liquido: number, reembolsado: number, metodo: string }[]} pagamentos */
function resumirPagamentos(pagamentos, meses) {
  const porMes = Object.fromEntries(meses.map((m) => [m,
    { mes: m, bruto: 0, taxas: 0, liquido: 0, reembolsado: 0, pagamentos: 0, porMetodo: {} }]));
  for (const p of pagamentos) {
    const linha = porMes[chaveMes(p.data)];
    if (!linha || !['approved', 'refunded', 'charged_back'].includes(p.status)) continue;
    linha.bruto += p.bruto;
    linha.taxas += p.taxas;
    linha.liquido += p.liquido;
    linha.reembolsado += p.reembolsado;
    linha.pagamentos += 1;
    linha.porMetodo[p.metodo] = (linha.porMetodo[p.metodo] || 0) + p.bruto;
  }
  return Object.values(porMes);
}

module.exports = { montar, calcularUsuarios, despesasPorCategoria, resumirPagamentos, ultimosMeses, somaMes };
