/**
 * Pedidos: criação, confirmação de pagamento e liberação do que foi comprado.
 *
 * Os preços SEMPRE vêm do banco — o frontend só diz o que quer comprar.
 * Toda mudança de status passa por `aplicarPagamento`, que é idempotente:
 * o Mercado Pago pode mandar o mesmo aviso várias vezes sem liberar nada em dobro.
 */
const db = require('../db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const mp = require('./mercadopago.service');
const ativacao = require('./ativacao.service');

/** Modo de teste sem credenciais (PAGAMENTO_SIMULADO=true). Nunca vale em produção. */
const simulado = () => env.PAGAMENTO_SIMULADO && !env.isProd;

const PRAZO = { mensal: '1 month', anual: '1 year' };

const pedidoToPublic = (o, itens = []) => ({
  id: o.id,
  status: o.status,
  total: o.total_centavos,
  moeda: o.moeda,
  checkoutUrl: ['pendente', 'recusado'].includes(o.status) ? o.checkout_url : null,
  preferenceId: ['pendente', 'recusado'].includes(o.status) ? o.gateway_preference_id : null,
  pagoEm: o.pago_em,
  criadoEm: o.created_at,
  itens: itens.map((i) => ({
    tipo: i.tipo, descricao: i.descricao, ciclo: i.ciclo,
    quantidade: i.quantidade, precoUnit: i.preco_unit_centavos, ativacao: i.ativacao || null,
  })),
});

/** Converte o carrinho ({ tipo, slug, ciclo, quantidade }) em itens com preço do banco. */
async function montarItens(carrinho) {
  const planos = carrinho.filter((i) => i.tipo === 'plano');
  if (planos.length > 1) throw new AppError('Escolha apenas um plano por pedido.');

  const itens = [];
  for (const item of carrinho) {
    if (item.tipo === 'plano') {
      const { rows } = await db.query('SELECT * FROM plans WHERE slug = $1 AND ativo', [item.slug]);
      const plano = rows[0];
      if (!plano) throw new AppError(`Plano "${item.slug}" não encontrado.`, 404);
      const ciclo = item.ciclo === 'anual' ? 'anual' : 'mensal';
      itens.push({
        tipo: 'plano', plan_id: plano.id, product_id: null, ciclo, quantidade: 1,
        descricao: `Plano ${plano.nome} (${ciclo})`,
        preco_unit_centavos: ciclo === 'anual' ? plano.preco_anual_centavos : plano.preco_mensal_centavos,
      });
    } else {
      const { rows } = await db.query('SELECT * FROM products WHERE slug = $1 AND ativo', [item.slug]);
      const produto = rows[0];
      if (!produto) throw new AppError(`Produto "${item.slug}" não encontrado.`, 404);
      itens.push({
        tipo: 'produto', plan_id: null, product_id: produto.id, ciclo: produto.recorrencia,
        quantidade: produto.recorrencia === 'unico' ? item.quantidade || 1 : 1,
        descricao: produto.nome, preco_unit_centavos: produto.preco_centavos,
        // NeuraBot / NeuraWave: conta que o produto vai gerenciar (obrigatória para eles)
        ativacao: ativacao.validar(produto.slug, item.ativacao),
      });
    }
  }
  if (itens.some((i) => i.preco_unit_centavos <= 0)) throw new AppError('Há um item sem preço definido.', 422);
  return itens;
}

/**
 * Cria o pedido + preferência no Mercado Pago.
 * Devolve o pedido (o site abre /checkout/:id com o formulário de pagamento) e a URL do Checkout Pro (reserva).
 */
async function criarCheckout(usuario, carrinho) {
  if (!mp.configurado() && !simulado()) {
    throw new AppError('Pagamentos ainda não estão configurados. Defina MP_ACCESS_TOKEN no .env do backend.', 503);
  }
  const itens = await montarItens(carrinho);
  const total = itens.reduce((s, i) => s + i.preco_unit_centavos * i.quantidade, 0);

  const pedido = await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      'INSERT INTO orders (user_id, total_centavos) VALUES ($1, $2) RETURNING *', [usuario.id, total]);
    const o = rows[0];
    for (const i of itens) {
      const r = await tx.query(
        `INSERT INTO order_items (order_id, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos, ativacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb) RETURNING id`,
        [o.id, i.tipo, i.plan_id, i.product_id, i.ciclo, i.descricao, i.quantidade, i.preco_unit_centavos,
          i.ativacao ? JSON.stringify(i.ativacao) : null]);
      i.id = r.rows[0].id;
    }
    return o;
  });

  // Modo simulado (sem credenciais): o pedido fica pendente e o checkout oferece "Simular pagamento".
  if (!mp.configurado()) return { pedido: pedidoToPublic(pedido, itens), checkoutUrl: null };

  try {
    const { preferenceId, checkoutUrl } = await mp.criarPreferencia(pedido, itens, usuario);
    const { rows } = await db.query(
      'UPDATE orders SET gateway_preference_id = $2, checkout_url = $3 WHERE id = $1 RETURNING *',
      [pedido.id, preferenceId, checkoutUrl]);
    return { pedido: pedidoToPublic(rows[0], itens), checkoutUrl };
  } catch (err) {
    await db.query(`UPDATE orders SET status = 'cancelado', gateway_status = 'erro_preferencia' WHERE id = $1`, [pedido.id]);
    console.error('❌ Mercado Pago recusou a preferência:', err.message || err);
    throw new AppError('Não foi possível iniciar o pagamento agora. Tente novamente em instantes.', 502);
  }
}

/**
 * Aplica o resultado de um pagamento ao pedido. Chamado pelo webhook e pela tela de retorno.
 * @param {{ id, status, pedidoId, valorCentavos, moeda }} pagamento  (de mp.buscarPagamento)
 */
async function aplicarPagamento(pagamento) {
  if (!pagamento.pedidoId) return null;
  const novoStatus = mp.statusDoPedido(pagamento.status);

  return db.transaction(async (tx) => {
    // FOR UPDATE: dois avisos simultâneos do mesmo pagamento não liberam o produto duas vezes
    const { rows } = await tx.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [pagamento.pedidoId]);
    const pedido = rows[0];
    if (!pedido) return null;

    if (novoStatus === 'pago' && (pagamento.valorCentavos !== pedido.total_centavos || pagamento.moeda !== pedido.moeda)) {
      console.error(`❌ Valor pago diferente do pedido ${pedido.id}: ${pagamento.valorCentavos} ${pagamento.moeda}`);
      await tx.query(`UPDATE orders SET status = 'em_analise', gateway_payment_id = $2, gateway_status = $3 WHERE id = $1`,
        [pedido.id, pagamento.id, `valor_divergente:${pagamento.status}`]);
      return { ...pedido, status: 'em_analise' };
    }

    // Um pedido já pago só muda para reembolsado
    if (pedido.status === 'pago' && novoStatus !== 'reembolsado') return pedido;
    if (pedido.status === novoStatus) return pedido;

    const { rows: atualizados } = await tx.query(
      `UPDATE orders SET status = $2::text, gateway_payment_id = $3, gateway_status = $4,
         pago_em = CASE WHEN $2::text = 'pago' THEN COALESCE(pago_em, now()) ELSE pago_em END
       WHERE id = $1 RETURNING *`,
      [pedido.id, novoStatus, pagamento.id, pagamento.status]);

    if (novoStatus === 'pago') await liberarItens(tx, pedido);
    if (novoStatus === 'reembolsado' && pedido.status === 'pago') await revogarItens(tx, pedido);
    return atualizados[0];
  });
}

async function liberarItens(tx, pedido) {
  const { rows: itens } = await tx.query(
    `SELECT oi.*, pl.slug AS plano_slug, pr.slug AS produto_slug FROM order_items oi
       LEFT JOIN plans pl ON pl.id = oi.plan_id LEFT JOIN products pr ON pr.id = oi.product_id
     WHERE oi.order_id = $1`,
    [pedido.id]);

  for (const i of itens) {
    if (i.tipo === 'plano') {
      // Renovar o mesmo plano soma o prazo ao que ainda falta; trocar de plano começa de agora
      await tx.query(
        `UPDATE users SET plano = $2::text,
           plano_expira_em = CASE WHEN plano = $2::text AND plano_expira_em > now()
                                  THEN plano_expira_em + $3::interval ELSE now() + $3::interval END
         WHERE id = $1`,
        [pedido.user_id, i.plano_slug, PRAZO[i.ciclo] || PRAZO.mensal]);
    } else {
      const prazo = PRAZO[i.ciclo] || null;   // compra única ('unico') não expira
      await tx.query(
        `INSERT INTO user_products (user_id, product_id, order_id, status, expira_em)
         VALUES ($1, $2, $3, 'ativo', CASE WHEN $4::text IS NULL THEN NULL ELSE now() + $4::text::interval END)
         ON CONFLICT (user_id, product_id) DO UPDATE SET
           status = 'ativo', order_id = EXCLUDED.order_id,
           expira_em = CASE WHEN $4::text IS NULL THEN NULL
                            WHEN user_products.expira_em > now() THEN user_products.expira_em + $4::text::interval
                            ELSE now() + $4::text::interval END`,
        [pedido.user_id, i.product_id, pedido.id, prazo]);
      // A conta informada na compra passa a ser a conta gerenciada pelo produto no NeuraManager
      if (i.ativacao) await ativacao.salvar(tx, pedido.user_id, i.produto_slug, i.ativacao);
    }
  }
}

async function revogarItens(tx, pedido) {
  await tx.query(`UPDATE user_products SET status = 'cancelado' WHERE order_id = $1`, [pedido.id]);
  const { rows } = await tx.query(
    `SELECT pl.slug FROM order_items oi JOIN plans pl ON pl.id = oi.plan_id WHERE oi.order_id = $1`, [pedido.id]);
  if (rows[0]) {
    await tx.query(`UPDATE users SET plano = 'gratuito', plano_expira_em = NULL WHERE id = $1 AND plano = $2`,
      [pedido.user_id, rows[0].slug]);
  }
}

async function listarDoUsuario(userId) {
  const { rows: pedidos } = await db.query(
    'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50', [userId]);
  if (!pedidos.length) return [];
  const { rows: itens } = await db.query(
    'SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])', [pedidos.map((p) => p.id)]);
  return pedidos.map((p) => pedidoToPublic(p, itens.filter((i) => i.order_id === p.id)));
}

/**
 * Paga um pedido pendente com os dados do formulário do Mercado Pago (Payment Brick) no site.
 * Cartão aprovado libera na hora; Pix e boleto ficam pendentes até o Mercado Pago confirmar (webhook).
 */
async function pagar(usuario, pedidoId, dados) {
  if (!mp.configurado()) throw new AppError('Pagamentos ainda não estão configurados.', 503);
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [pedidoId, usuario.id]);
  const pedido = rows[0];
  if (!pedido) throw new AppError('Pedido não encontrado.', 404);
  // Recusado pode tentar de novo (ex.: outro cartão); pago, em análise ou reembolsado não.
  if (!['pendente', 'recusado'].includes(pedido.status)) {
    throw new AppError('Este pedido não está mais aguardando pagamento.', 409);
  }

  let pagamento;
  try {
    pagamento = await mp.criarPagamento(pedido, dados);
  } catch (err) {
    console.error('❌ Mercado Pago recusou o pagamento:', err.message || err);
    throw new AppError('O Mercado Pago não aceitou os dados do pagamento. Confira e tente novamente.', 502);
  }
  await db.query('UPDATE orders SET gateway_payment_id = $2, gateway_status = $3 WHERE id = $1',
    [pedido.id, pagamento.id, pagamento.status]);
  await aplicarPagamento(pagamento);
  return {
    pedido: await buscarDoUsuario(usuario.id, pedido.id),
    pagamento: {
      id: pagamento.id, status: pagamento.status, statusDetalhe: pagamento.statusDetalhe, metodo: pagamento.metodo,
      pix: pagamento.pix, boletoUrl: pagamento.boletoUrl,
    },
  };
}

/** Só com PAGAMENTO_SIMULADO=true fora de produção: aprova o pedido como se o Mercado Pago tivesse confirmado. */
async function simularPagamento(usuario, pedidoId) {
  if (!simulado()) throw new AppError('Rota não encontrada.', 404);
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [pedidoId, usuario.id]);
  if (!rows[0]) throw new AppError('Pedido não encontrado.', 404);
  await aplicarPagamento({
    id: `simulado-${Date.now()}`, status: 'approved', pedidoId,
    valorCentavos: rows[0].total_centavos, moeda: rows[0].moeda,
  });
  return buscarDoUsuario(usuario.id, pedidoId);
}

async function buscarDoUsuario(userId, pedidoId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [pedidoId, userId]);
  if (!rows[0]) throw new AppError('Pedido não encontrado.', 404);
  const { rows: itens } = await db.query('SELECT * FROM order_items WHERE order_id = $1', [pedidoId]);
  return pedidoToPublic(rows[0], itens);
}

module.exports = {
  criarCheckout, pagar, simularPagamento, aplicarPagamento, listarDoUsuario, buscarDoUsuario, montarItens, pedidoToPublic,
  simulado,
};
