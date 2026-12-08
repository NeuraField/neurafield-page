/**
 * Pedidos: criação, confirmação de pagamento e liberação do que foi comprado.
 *
 * Os preços SEMPRE vêm do banco — o frontend só diz o que quer comprar.
 * Toda mudança de status passa por `aplicarPagamento`, que é idempotente:
 * o Mercado Pago pode mandar o mesmo aviso várias vezes sem liberar nada em dobro.
 *
 * Assinaturas: produtos mensais e planos são cobrados automaticamente no cartão a cada ciclo.
 *   - o pedido inicial ganha uma linha em `subscriptions`; ao pagar no site, o cartão vira uma assinatura no MP;
 *   - cada cobrança aprovada chega pelo webhook (`aplicarCobrancaAssinatura`): a 1ª paga o pedido inicial, as
 *     seguintes viram pedidos de renovação, e todas estendem o acesso (`liberarItens`);
 *   - cancelar para as próximas cobranças; o acesso continua até o fim do período pago.
 * Desconto de primeira compra (DESCONTO_PRIMEIRA_COMPRA %): só para quem nunca teve um pedido pago, só na 1ª cobrança.
 */
const db = require('../db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const mp = require('./mercadopago.service');
const ativacao = require('./ativacao.service');

/** Modo de teste sem credenciais (PAGAMENTO_SIMULADO=true). Nunca vale em produção. */
const simulado = () => env.PAGAMENTO_SIMULADO && !env.isProd;

const PRAZO = { mensal: '1 month', anual: '1 year' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const recorrente = (ciclo) => ciclo === 'mensal' || ciclo === 'anual';

/** % de desconto que a conta ainda tem direito (primeira compra = nenhum pedido pago antes). */
async function percentualDesconto(userId, q = db) {
  if (!env.DESCONTO_PRIMEIRA_COMPRA) return 0;
  const { rows } = await q.query('SELECT 1 FROM orders WHERE user_id = $1 AND pago_em IS NOT NULL LIMIT 1', [userId]);
  return rows.length ? 0 : env.DESCONTO_PRIMEIRA_COMPRA;
}

const pedidoToPublic = (o, itens = []) => ({
  id: o.id,
  status: o.status,
  total: o.total_centavos,
  subtotal: o.subtotal_centavos ?? o.total_centavos,
  desconto: o.desconto_centavos || 0,
  recorrente: Boolean(o.subscription_id),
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

  // Assinatura (cobrança automática) e compra avulsa não se misturam no mesmo pedido
  const recorrentes = itens.filter((i) => recorrente(i.ciclo));
  if (recorrentes.length && recorrentes.length < itens.length) {
    throw new AppError('Assinaturas e pacotes avulsos são pagos separadamente. Finalize um de cada vez.', 422);
  }
  if (new Set(recorrentes.map((i) => i.ciclo)).size > 1) {
    throw new AppError('Itens mensais e anuais são assinados separadamente. Finalize um de cada vez.', 422);
  }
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
  const subtotal = itens.reduce((s, i) => s + i.preco_unit_centavos * i.quantidade, 0);
  const desconto = Math.floor((subtotal * await percentualDesconto(usuario.id)) / 100);
  const total = subtotal - desconto;
  const ciclo = recorrente(itens[0].ciclo) ? itens[0].ciclo : null;

  let assinatura = null;
  const pedido = await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      'INSERT INTO orders (user_id, total_centavos, subtotal_centavos, desconto_centavos) VALUES ($1, $2, $3, $4) RETURNING *',
      [usuario.id, total, subtotal, desconto]);
    let o = rows[0];
    for (const i of itens) {
      const r = await tx.query(
        `INSERT INTO order_items (order_id, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos, ativacao)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb) RETURNING id`,
        [o.id, i.tipo, i.plan_id, i.product_id, i.ciclo, i.descricao, i.quantidade, i.preco_unit_centavos,
          i.ativacao ? JSON.stringify(i.ativacao) : null]);
      i.id = r.rows[0].id;
    }
    if (ciclo) {
      const s = await tx.query(
        `INSERT INTO subscriptions (user_id, pedido_inicial_id, ciclo, descricao, valor_centavos)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [usuario.id, o.id, ciclo, `NeuraField: ${itens.map((i) => i.descricao).join(', ')}`, subtotal]);
      assinatura = s.rows[0];
      o = (await tx.query('UPDATE orders SET subscription_id = $2 WHERE id = $1 RETURNING *', [o.id, assinatura.id])).rows[0];
    }
    return o;
  });

  // Modo simulado (sem credenciais): o pedido fica pendente e o checkout oferece "Simular pagamento".
  if (!mp.configurado()) return { pedido: pedidoToPublic(pedido, itens), checkoutUrl: null };

  if (assinatura) {
    // Com a chave pública, o cartão é digitado no próprio site (pagar). Sem ela, o cliente autoriza no Mercado Pago.
    if (env.MP_PUBLIC_KEY) return { pedido: pedidoToPublic(pedido, itens), checkoutUrl: null };
    try {
      const a = await mp.criarAssinatura({ assinatura, pedido, email: usuario.email });
      await db.query('UPDATE subscriptions SET gateway_preapproval_id = $2, updated_at = now() WHERE id = $1', [assinatura.id, a.id]);
      const { rows } = await db.query('UPDATE orders SET checkout_url = $2 WHERE id = $1 RETURNING *', [pedido.id, a.initPoint]);
      return { pedido: pedidoToPublic(rows[0], itens), checkoutUrl: a.initPoint };
    } catch (err) {
      await db.query(`UPDATE orders SET status = 'cancelado', gateway_status = 'erro_assinatura' WHERE id = $1`, [pedido.id]);
      console.error('❌ Mercado Pago recusou a assinatura:', err.message || err);
      throw new AppError('Não foi possível iniciar a assinatura agora. Tente novamente em instantes.', 502);
    }
  }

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

/**
 * Qualquer pagamento vindo do Mercado Pago (webhook ou tela de retorno): pedido avulso ou cobrança de assinatura.
 * As cobranças automáticas carregam a referência "sub:<id da assinatura>".
 */
async function processarPagamento(pagamento) {
  const ref = String(pagamento.pedidoId || '');
  if (ref.startsWith('sub:')) return aplicarCobrancaAssinatura(pagamento, ref.slice(4));
  if (!UUID.test(ref)) return null;
  return aplicarPagamento(pagamento);
}

/** Webhook subscription_authorized_payment: uma cobrança automática da assinatura. */
async function processarCobrancaAutorizada(cobrancaId) {
  const c = await mp.buscarCobrancaAssinatura(cobrancaId);
  if (!c.paymentId || !c.preapprovalId) return null;      // ainda agendada: nada a fazer
  const { rows } = await db.query('SELECT id FROM subscriptions WHERE gateway_preapproval_id = $1', [c.preapprovalId]);
  if (!rows[0]) return null;
  return aplicarCobrancaAssinatura(await mp.buscarPagamento(c.paymentId), rows[0].id);
}

/** Webhook subscription_preapproval: a assinatura mudou (autorizada, pausada, cancelada...). */
async function sincronizarAssinatura(preapprovalId) {
  const a = await mp.buscarAssinatura(preapprovalId);
  const { rows } = await db.query(
    `UPDATE subscriptions SET gateway_preapproval_id = COALESCE(gateway_preapproval_id, $2::text), status = $3::text,
       proxima_cobranca = COALESCE($4::timestamptz, proxima_cobranca),
       cancelada_em = CASE WHEN $3::text = 'cancelada' THEN COALESCE(cancelada_em, now()) ELSE cancelada_em END, updated_at = now()
     WHERE gateway_preapproval_id = $2::text OR ($1::text IS NOT NULL AND id::text = $1::text) RETURNING *`,
    [a.assinaturaId, a.id, a.status, a.proximaCobranca]);
  return rows[0] || null;
}

/**
 * Uma cobrança da assinatura. Idempotente: o mesmo pagamento nunca vira dois pedidos.
 * 1ª cobrança aprovada → paga o pedido inicial (e as próximas passam a ser no valor cheio, sem o desconto).
 * Cobranças seguintes → pedido de renovação pago, que estende o acesso por mais um ciclo.
 * Cobrança recusada → nada é liberado; o Mercado Pago tenta de novo sozinho.
 */
async function aplicarCobrancaAssinatura(pagamento, assinaturaId) {
  if (!UUID.test(String(assinaturaId))) return null;
  const { rows: conhecido } = await db.query('SELECT id FROM orders WHERE gateway_payment_id = $1', [pagamento.id]);
  if (conhecido[0]) return aplicarPagamento({ ...pagamento, pedidoId: conhecido[0].id });   // ex.: estorno de uma cobrança
  if (mp.statusDoPedido(pagamento.status) !== 'pago') return null;

  const { rows } = await db.query(
    `SELECT s.*, o.status AS status_inicial FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id WHERE s.id = $1`,
    [assinaturaId]);
  const sub = rows[0];
  if (!sub) return null;

  const primeira = sub.status_inicial !== 'pago';
  const pedidoId = primeira ? sub.pedido_inicial_id : await criarPedidoRenovacao(sub, pagamento);
  const resultado = await aplicarPagamento({ ...pagamento, pedidoId });

  await db.query(
    `UPDATE subscriptions SET status = CASE WHEN status = 'pendente' THEN 'ativa' ELSE status END,
       proxima_cobranca = CASE WHEN $3 THEN now() + $2::interval ELSE proxima_cobranca END,
       updated_at = now() WHERE id = $1`,
    [sub.id, PRAZO[sub.ciclo], resultado?.status === 'pago']);

  if (primeira && resultado?.status === 'pago' && resultado.desconto_centavos > 0 && sub.gateway_preapproval_id && mp.configurado()) {
    try { await mp.atualizarValorAssinatura(sub.gateway_preapproval_id, sub.valor_centavos); }
    catch (err) { console.error(`❌ Não foi possível tirar o desconto da assinatura ${sub.id}:`, err.message); }
  }
  return resultado;
}

/** Pedido de renovação (cópia dos itens do pedido inicial, no valor cheio), já ligado ao pagamento. */
async function criarPedidoRenovacao(sub, pagamento) {
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `INSERT INTO orders (user_id, total_centavos, subtotal_centavos, subscription_id, gateway_payment_id, gateway_status)
       VALUES ($1, $2, $2, $3, $4, 'renovacao')
       ON CONFLICT (gateway_payment_id) WHERE gateway_payment_id IS NOT NULL DO NOTHING RETURNING id`,
      [sub.user_id, sub.valor_centavos, sub.id, pagamento.id]);
    if (!rows[0]) return (await tx.query('SELECT id FROM orders WHERE gateway_payment_id = $1', [pagamento.id])).rows[0].id;
    await tx.query(
      `INSERT INTO order_items (order_id, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos)
       SELECT $1, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos FROM order_items WHERE order_id = $2`,
      [rows[0].id, sub.pedido_inicial_id]);
    return rows[0].id;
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
  // O desconto é só da primeira compra: se outro pedido foi pago nesse meio-tempo, este precisa ser refeito
  if (pedido.desconto_centavos > 0 && !(await percentualDesconto(usuario.id))) {
    await db.query(`UPDATE orders SET status = 'cancelado', gateway_status = 'desconto_ja_usado' WHERE id = $1`, [pedido.id]);
    throw new AppError('O desconto de primeira compra já foi usado em outro pedido. Faça o pedido de novo para ver o valor atualizado.', 409);
  }
  if (pedido.subscription_id) return assinar(usuario, pedido, dados);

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

/** Pedido de assinatura: o cartão do formulário vira uma assinatura no Mercado Pago, que cobra sozinho a cada ciclo. */
async function assinar(usuario, pedido, dados) {
  if (!dados.token || ['pix', 'bolbradesco', 'pec'].includes(dados.payment_method_id)) {
    throw new AppError('Assinaturas são cobradas automaticamente no cartão de crédito. Escolha cartão para continuar.', 422);
  }
  const { rows } = await db.query('SELECT * FROM subscriptions WHERE id = $1', [pedido.subscription_id]);
  const sub = rows[0];
  if (sub.status === 'ativa') throw new AppError('Esta assinatura já está ativa.', 409);

  let a;
  try {
    a = await mp.criarAssinatura({ assinatura: sub, pedido, email: dados.payer?.email || usuario.email, cardTokenId: dados.token });
  } catch (err) {
    console.error('❌ Mercado Pago recusou a assinatura:', err.message || err);
    throw new AppError('O Mercado Pago não aceitou o cartão para a assinatura. Confira os dados ou use outro cartão.', 502);
  }
  await db.query(
    `UPDATE subscriptions SET gateway_preapproval_id = $2, status = $3, proxima_cobranca = $4, updated_at = now() WHERE id = $1`,
    [sub.id, a.id, a.status, a.proximaCobranca]);
  await db.query('UPDATE orders SET gateway_status = $2 WHERE id = $1', [pedido.id, `assinatura_${a.statusBruto}`]);
  return {
    pedido: await buscarDoUsuario(usuario.id, pedido.id),
    // A primeira cobrança é feita pelo Mercado Pago logo em seguida; o produto é liberado quando ela for aprovada.
    pagamento: { id: a.id, status: a.status === 'ativa' ? 'in_process' : 'pending', statusDetalhe: 'assinatura_autorizada',
      metodo: dados.payment_method_id, pix: null, boletoUrl: null },
    assinatura: { id: sub.id, status: a.status },
  };
}

/** Assinaturas da conta (para acompanhar e cancelar em Pedidos e pagamentos). */
async function listarAssinaturas(userId) {
  const { rows } = await db.query(
    `SELECT s.*, o.status AS status_inicial FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id
     WHERE s.user_id = $1 AND (o.status = 'pago' OR s.status <> 'pendente') ORDER BY s.created_at DESC`, [userId]);
  return rows.map((s) => ({
    id: s.id, status: s.status, ciclo: s.ciclo, descricao: s.descricao.replace(/^NeuraField: /, ''),
    valor: s.valor_centavos, proximaCobranca: s.status === 'ativa' ? s.proxima_cobranca : null,
    canceladaEm: s.cancelada_em, criadaEm: s.created_at,
  }));
}

/** Cancela as próximas cobranças. O acesso continua até o fim do período que já foi pago. */
async function cancelarAssinatura(usuario, assinaturaId) {
  const { rows } = await db.query('SELECT * FROM subscriptions WHERE id = $1 AND user_id = $2', [assinaturaId, usuario.id]);
  const sub = rows[0];
  if (!sub) throw new AppError('Assinatura não encontrada.', 404);
  if (sub.status !== 'cancelada') {
    if (sub.gateway_preapproval_id && mp.configurado()) {
      try { await mp.cancelarAssinatura(sub.gateway_preapproval_id); }
      catch (err) {
        console.error('❌ Não foi possível cancelar a assinatura no Mercado Pago:', err.message);
        throw new AppError('Não foi possível cancelar agora. Tente de novo em instantes ou fale com o suporte.', 502);
      }
    }
    await db.query(`UPDATE subscriptions SET status = 'cancelada', cancelada_em = now(), updated_at = now() WHERE id = $1`, [sub.id]);
  }
  return (await listarAssinaturas(usuario.id)).find((a) => a.id === sub.id) || null;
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
  if (rows[0].subscription_id) {
    await db.query(
      `UPDATE subscriptions s SET status = 'ativa', proxima_cobranca = now() + CASE s.ciclo WHEN 'anual' THEN interval '1 year' ELSE interval '1 month' END,
         updated_at = now() WHERE s.id = $1`, [rows[0].subscription_id]);
  }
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
  simulado, percentualDesconto, processarPagamento, processarCobrancaAutorizada, sincronizarAssinatura, aplicarCobrancaAssinatura,
  listarAssinaturas, cancelarAssinatura,
};
