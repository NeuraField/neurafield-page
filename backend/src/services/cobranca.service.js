/**
 * Conferência das cobranças (jobs/tarefas.js chama a cada rodada): o que o aviso do Mercado Pago não trouxe, a gente busca.
 * Tudo é idempotente, e uma falha não para as outras.
 *
 *   assinaturas   uma vez por dia cada uma; as que esperam a 1ª cobrança ou o cancelamento, em toda rodada. Antes, as que
 *                 ficaram sem resposta ao nascer: o Mercado Pago pode ter criado e estar cobrando
 *   compras       Pix, boleto e cartão parados nos últimos 10 dias
 *   lembretes     renovação anual chegando e acesso pago por período acabando (um e-mail por fato)
 */
const db = require('../db');
const env = require('../config/env');
const mp = require('./mercadopago.service');
const orders = require('./orders.service');
const avisos = require('./avisosPagamento.service');

/** Roda `fn` para cada linha, uma de cada vez (sem afogar o Mercado Pago). Devolve quantas falharam. */
async function cadaUm(rows, nome, fn) {
  let falhas = 0;
  for (const r of rows) {
    try { await fn(r); }
    catch (err) { falhas += 1; console.error(`❌ Conferência de ${nome} ${r.id}:`, err.message); }
  }
  return falhas;
}

async function conferirAssinaturas() {
  const { rows: semResposta } = await db.query(`SELECT * FROM subscriptions WHERE criando_em < now() - interval '2 minutes'`);
  await cadaUm(semResposta, 'assinatura sem resposta', orders.resolverCriacao);
  const { rows } = await db.query(
    `SELECT s.* FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id
     WHERE s.gateway_preapproval_id IS NOT NULL AND (
       (s.status = 'cancelada' AND s.gateway_cancelada_em IS NULL)
       OR (s.status IN ('ativa', 'pausada') AND (o.pago_em IS NULL OR s.conferida_em IS NULL OR s.conferida_em < now() - interval '20 hours'))
       -- Autorizada na página do Mercado Pago, ou cobrada bem na hora do cancelamento: o aviso também pode ter se perdido
       OR (GREATEST(s.created_at, s.cancelada_em) > now() - interval '10 days'
           AND (s.conferida_em IS NULL OR s.conferida_em < now() - interval '20 hours')))
     ORDER BY s.conferida_em NULLS FIRST LIMIT 200`);
  return [rows.length, await cadaUm(rows, 'assinatura', orders.conferirAssinatura)];
}

async function conferirCompras() {
  const { rows } = await db.query(
    `SELECT id FROM orders WHERE subscription_id IS NULL AND pago_em IS NULL AND status IN ('pendente', 'em_analise', 'recusado')
       AND created_at > now() - interval '10 days' AND COALESCE(gateway_payment_id, gateway_preference_id) IS NOT NULL
     ORDER BY created_at LIMIT 200`);
  return [rows.length, await cadaUm(rows, 'pedido', (o) => orders.conferirPedido(o.id))];
}

/** A cobrança do anual é alta: avisa 10 dias antes, a tempo de cancelar. */
async function lembrarRenovacaoAnual() {
  const { rows } = await db.query(
    `SELECT s.* FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id
     WHERE s.ciclo = 'anual' AND s.status = 'ativa' AND o.pago_em IS NOT NULL
       AND s.proxima_cobranca > now() AND s.proxima_cobranca <= now() + interval '10 days'`);
  await cadaUm(rows, 'lembrete', (s) => avisos.paraCliente(`renova:${s.id}:${s.proxima_cobranca.toISOString().slice(0, 7)}`, s.user_id,
    (u) => avisos.email.enviarLembreteRenovacao(u, { descricao: s.descricao.replace(/^NeuraField: /, ''), valor: s.valor_centavos, data: s.proxima_cobranca })));
}

/** Quem pagou só um período não é cobrado de novo: avisa 5 dias antes de acabar, com o link para pagar mais um. */
async function lembrarFimDoPeriodo() {
  const { rows } = await db.query(
    `SELECT u.id, 'plano' AS tipo, pl.slug, 'Plano ' || pl.nome AS nome, u.plano_expira_em AS ate, ult.ciclo
       FROM users u JOIN plans pl ON pl.slug = u.plano AND pl.ativo
       JOIN LATERAL (SELECT o.subscription_id, oi.ciclo FROM orders o JOIN order_items oi ON oi.order_id = o.id
                     WHERE o.user_id = u.id AND o.status = 'pago' AND oi.plan_id = pl.id ORDER BY o.pago_em DESC LIMIT 1) ult
         ON ult.subscription_id IS NULL
      WHERE u.ativo AND u.plano_expira_em > now() AND u.plano_expira_em <= now() + interval '5 days'
     UNION ALL
     SELECT up.user_id, 'produto', pr.slug, pr.nome, up.expira_em, pr.recorrencia
       FROM user_products up JOIN products pr ON pr.id = up.product_id AND pr.ativo
       JOIN orders o ON o.id = up.order_id AND o.subscription_id IS NULL
      WHERE up.status = 'ativo' AND up.expira_em > now() AND up.expira_em <= now() + interval '5 days'`);
  await cadaUm(rows, 'aviso de fim', (r) => {
    const q = r.tipo === 'plano' ? `plano=${r.slug}&ciclo=${r.ciclo}` : `produto=${r.slug}`;
    return avisos.paraCliente(`fim:${r.id}:${r.slug}:${r.ate.toISOString().slice(0, 10)}`, r.id, (u) =>
      avisos.email.enviarAcessoAcabando(u, { descricao: r.nome, ate: r.ate, link: `${env.FRONTEND_URL}/checkout?${q}&renovacao=avulsa` }));
  });
}

async function rodar() {
  let resumo = 'Mercado Pago não configurado';
  if (mp.configurado()) {
    const [a, fa] = await conferirAssinaturas();
    const [c, fc] = await conferirCompras();
    resumo = `${a} assinaturas (${fa} com erro), ${c} compras (${fc} com erro)`;
  }
  await lembrarRenovacaoAnual();
  await lembrarFimDoPeriodo();
  // Prazo prometido na migration 013: depois de 2 anos, nem o hash fica
  await db.query(`DELETE FROM beneficios_usados WHERE usado_em < now() - interval '2 years'`);
  return resumo;
}

module.exports = { rodar };
