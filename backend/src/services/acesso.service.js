/**
 * O que cada conta pagou para usar: plano, produtos e até quando.
 *
 * A validade nunca é somada nem subtraída "no olho": ela é RECALCULADA a partir dos pedidos pagos, do mais antigo para
 * o mais novo. Assim um reembolso tira exatamente o que aquele pagamento deu, um aviso repetido não soma nada e a
 * ordem em que os avisos chegam não importa.
 *
 *   mesmo plano ou produto    soma o período ao que ainda falta
 *   outro plano               vale na hora; os dias que faltavam viram dias do plano novo, na proporção dos preços
 *   renovação de um plano que o cliente já trocou   nunca muda o plano: vira dias do plano atual (vale também para a
 *                                                   1ª cobrança que só passou depois de a assinatura ser cancelada)
 */
const db = require('../db');

const DIA = 24 * 60 * 60 * 1000;
/** Folga para quem tem renovação automática: a cobrança pode atrasar horas ou passar só na 2ª tentativa do cartão. */
const CARENCIA_DIAS = 5;
/** A folga só entra perto do fim; antes disso a data mostrada ao cliente é a que ele pagou. */
const PERTO_DO_FIM = 2 * DIA;

/** Soma um ciclo, sem pular mês (31/01 + 1 mês = 28/02). */
function somarCiclo(data, ciclo) {
  const d = new Date(data);
  const dia = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + (ciclo === 'anual' ? 12 : 1));
  if (d.getUTCDate() !== dia) d.setUTCDate(0);
  return d;
}

/** Tempo de um plano convertido para outro pela razão dos preços (10 dias do Core valem mais que 10 do Essencial). */
const converter = (ms, precoDe, precoPara) => (precoPara > 0 ? (ms * precoDe) / precoPara : 0);

/**
 * Refaz a conta a partir dos pedidos pagos.
 * @returns {Promise<{ plano: { slug, nome, preco, fim: Date } | null, produtos: Map<string, { slug, fim: Date | null, pedidoId }> }>}
 *   (o Map é por product_id; `fim` nulo = compra única, não vence)
 */
async function calcular(q, userId) {
  const { rows } = await q.query(
    `SELECT o.id AS pedido_id, o.pago_em, (s.id IS NOT NULL AND (s.pedido_inicial_id <> o.id OR s.cancelada_em < o.pago_em)) AS renovacao,
            oi.tipo, oi.ciclo, oi.product_id, pr.slug AS produto,
            pl.slug AS plano, pl.nome AS plano_nome, pl.preco_mensal_centavos AS preco
       FROM orders o JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN subscriptions s ON s.id = o.subscription_id
       LEFT JOIN plans pl ON pl.id = oi.plan_id LEFT JOIN products pr ON pr.id = oi.product_id
      WHERE o.user_id = $1 AND o.status = 'pago' ORDER BY o.pago_em, o.created_at, oi.id`, [userId]);

  let plano = null;
  const produtos = new Map();
  for (const i of rows) {
    const quando = new Date(i.pago_em);
    if (i.tipo === 'plano') {
      const atual = plano && plano.fim > quando ? plano : null;
      const novo = { slug: i.plano, nome: i.plano_nome, preco: i.preco };
      if (atual?.slug === i.plano) {
        plano = { ...novo, fim: somarCiclo(atual.fim, i.ciclo) };
      } else if (atual && i.renovacao) {
        const ms = somarCiclo(quando, i.ciclo) - quando;
        plano = { ...atual, fim: new Date(atual.fim.getTime() + converter(ms, i.preco, atual.preco)) };
      } else {
        const sobra = atual ? converter(atual.fim - quando, atual.preco, i.preco) : 0;
        plano = { ...novo, fim: new Date(somarCiclo(quando, i.ciclo).getTime() + sobra) };
      }
    } else {
      const atual = produtos.get(i.product_id);
      const fim = i.ciclo === 'mensal' || i.ciclo === 'anual'
        ? somarCiclo(atual?.fim > quando ? atual.fim : quando, i.ciclo) : null;
      produtos.set(i.product_id, { slug: i.produto, fim, pedidoId: i.pedido_id });
    }
  }
  return { plano, produtos };
}

/** Planos e produtos com renovação automática em dia (têm direito à folga). */
async function comRenovacao(q, userId) {
  const { rows } = await q.query(
    `SELECT pl.slug AS plano, oi.product_id FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id
       JOIN order_items oi ON oi.order_id = o.id LEFT JOIN plans pl ON pl.id = oi.plan_id
      WHERE s.user_id = $1 AND s.status = 'ativa' AND o.pago_em IS NOT NULL`, [userId]);
  return new Set(rows.map((r) => r.plano || r.product_id));
}

const comFolga = (fim, renova) => (fim && renova && fim - Date.now() <= PERTO_DO_FIM
  ? new Date(fim.getTime() + CARENCIA_DIAS * DIA) : fim);
const maior = (a, b) => (b && new Date(b) > a ? new Date(b) : a);

/**
 * Grava a validade do que está em `pedido` (plano e produtos), dentro da transação de quem chama.
 * Pagamento nunca encurta o que a conta já tem (ex.: dias dados de cortesia pela equipe). Com `exato` (reembolso ou
 * cancelamento), a data passa a ser a da conta refeita; se já passou, o acesso acaba. Com `soFolga` (conferência diária e
 * cobrança recusada, em que nada foi pago), só estica a data do que a conta já usa: não troca o plano nem tira nada.
 */
async function atualizar(tx, pedido, { exato = false, soFolga = false } = {}) {
  // Trava a conta: dois pagamentos ao mesmo tempo não calculam em cima da mesma fotografia
  const { rows: [u] } = await tx.query('SELECT plano, plano_expira_em FROM users WHERE id = $1 FOR UPDATE', [pedido.user_id]);
  const { rows: itens } = await tx.query(
    `SELECT oi.tipo, oi.product_id, pl.slug AS plano FROM order_items oi LEFT JOIN plans pl ON pl.id = oi.plan_id
      WHERE oi.order_id = $1`, [pedido.id]);
  const estado = await calcular(tx, pedido.user_id);
  const renova = await comRenovacao(tx, pedido.user_id);
  require('./sincronia.service').agendar(pedido.user_id);   // a neura-api precisa saber: libera ou para o bot na hora
  const acabou = (fim) => exato && fim && fim <= new Date();

  if (itens.some((i) => i.tipo === 'plano')) {
    const p = estado.plano;
    const fim = p && comFolga(p.fim, renova.has(p.slug));
    if (soFolga && u.plano !== p?.slug) {
      // Plano dado pela equipe, ou outro que a pessoa já escolheu: a assinatura antiga não manda nele
    } else if (!p || acabou(fim)) {
      const slugs = [p?.slug, ...itens.map((i) => i.plano)].filter(Boolean);
      await tx.query(`UPDATE users SET plano = 'gratuito', plano_expira_em = NULL WHERE id = $1 AND plano = ANY($2::text[])`,
        [pedido.user_id, slugs]);
    } else if (exato || u.plano !== p.slug) {
      await tx.query('UPDATE users SET plano = $2, plano_expira_em = $3 WHERE id = $1', [pedido.user_id, p.slug, fim]);
    } else if (u.plano_expira_em) {   // sem data = liberado pela equipe sem prazo: continua assim
      await tx.query('UPDATE users SET plano_expira_em = $2 WHERE id = $1', [pedido.user_id, maior(fim, u.plano_expira_em)]);
    }
  }

  for (const { product_id: id } of itens.filter((i) => i.tipo === 'produto')) {
    const p = estado.produtos.get(id);
    const { rows: [tem] } = await tx.query('SELECT status, expira_em FROM user_products WHERE user_id = $1 AND product_id = $2',
      [pedido.user_id, id]);
    if (soFolga && (!p || tem?.status !== 'ativo')) continue;
    let fim = p && comFolga(p.fim, renova.has(id));
    if (!p || acabou(fim)) {
      await tx.query(`UPDATE user_products SET status = 'cancelado' WHERE user_id = $1 AND product_id = $2`, [pedido.user_id, id]);
      continue;
    }
    if (!exato && tem?.status === 'ativo' && fim) fim = tem.expira_em ? maior(fim, tem.expira_em) : null;
    await tx.query(
      `INSERT INTO user_products (user_id, product_id, order_id, status, expira_em) VALUES ($1, $2, $3, 'ativo', $4)
       ON CONFLICT (user_id, product_id) DO UPDATE SET status = 'ativo', order_id = EXCLUDED.order_id, expira_em = EXCLUDED.expira_em`,
      [pedido.user_id, id, p.pedidoId, fim]);
  }
}

/** O que vale agora na conta, com a folga e os dias que a equipe deu (`calcular` só conhece o que foi pago). */
async function valendo(userId) {
  const { rows: [u] } = await db.query('SELECT plano, plano_expira_em FROM users WHERE id = $1', [userId]);
  const { rows } = await db.query(`SELECT product_id, expira_em FROM user_products WHERE user_id = $1 AND status = 'ativo'`, [userId]);
  return { plano: { slug: u.plano, fim: u.plano_expira_em }, produtos: new Map(rows.map((r) => [r.product_id, r.expira_em])) };
}

module.exports = { valendo, DIA, CARENCIA_DIAS, PERTO_DO_FIM, somarCiclo, converter, atualizar,
  calcular: (userId, q = db) => calcular(q, userId) };
