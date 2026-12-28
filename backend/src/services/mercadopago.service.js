/**
 * Integração com o Mercado Pago.
 *
 * Fluxo:
 *   1. POST /pedidos/checkout cria o pedido no banco e uma "preferência" aqui;
 *   2. o site abre a tela /checkout/:id com o formulário do Mercado Pago (Payment Brick: cartão, Pix,
 *      boleto). O cartão é digitado num campo do próprio Mercado Pago, que devolve só um token;
 *      POST /pedidos/:id/pagar cria o pagamento com esse token (`criarPagamento`).
 *      Sem MP_PUBLIC_KEY, o site manda o cliente para `checkoutUrl` (página do Mercado Pago, Checkout Pro);
 *   3. o Mercado Pago chama POST /pagamentos/webhook quando o pagamento muda de status.
 *
 * Assinaturas (produtos mensais e planos): no passo 2 o cartão vira uma "preapproval" (`criarAssinatura`) e o
 * Mercado Pago passa a cobrar sozinho a cada ciclo. Cada cobrança chega pelo webhook (tópicos payment,
 * subscription_authorized_payment e subscription_preapproval) e renova o acesso.
 *
 * Só preencha MP_ACCESS_TOKEN, MP_PUBLIC_KEY e MP_WEBHOOK_SECRET no .env — nada mais precisa mudar.
 * Use as credenciais de TESTE até validar tudo.
 */
const { MercadoPagoConfig, Preference, Payment, PreApproval, WebhookSignatureValidator } = require('mercadopago');
const env = require('../config/env');

let client = null;
function getClient() {
  if (!client) client = new MercadoPagoConfig({ accessToken: env.MP_ACCESS_TOKEN, options: { timeout: 10_000 } });
  return client;
}

const configurado = () => Boolean(env.MP_ACCESS_TOKEN);

/** O Mercado Pago só aceita notification_url pública (https). Em localhost ela é omitida. */
function urlWebhook() {
  return /^https:\/\//.test(env.API_PUBLIC_URL) ? `${env.API_PUBLIC_URL}/pagamentos/webhook?source_news=webhooks` : undefined;
}

/**
 * @param {{ id: string }} pedido
 * @param {{ descricao: string, quantidade: number, preco_unit_centavos: number, id: string }[]} itens
 * @param {{ nome: string, email: string }} usuario
 */
async function criarPreferencia(pedido, itens, usuario) {
  const front = env.FRONTEND_URL;
  const pref = await new Preference(getClient()).create({
    body: {
      // Com desconto, vai um item só com o total (o Mercado Pago não aceita item de valor negativo)
      items: pedido.desconto_centavos > 0
        ? [{ id: pedido.id, title: `Pedido NeuraField (desconto de primeira compra)`, quantity: 1,
          unit_price: pedido.total_centavos / 100, currency_id: 'BRL' }]
        : itens.map((i) => ({
          id: i.id,
          title: i.descricao,
          quantity: i.quantidade,
          unit_price: i.preco_unit_centavos / 100,
          currency_id: 'BRL',
        })),
      payer: { name: usuario.nome, email: usuario.email },
      external_reference: pedido.id,
      metadata: { pedido_id: pedido.id },
      back_urls: {
        success: `${front}/pagamento/sucesso`,
        pending: `${front}/pagamento/pendente`,
        failure: `${front}/pagamento/falha`,
      },
      // auto_return só é aceito com back_urls https
      ...(front.startsWith('https://') ? { auto_return: 'approved' } : {}),
      notification_url: urlWebhook(),
      statement_descriptor: env.MP_STATEMENT_DESCRIPTOR,
    },
    requestOptions: { idempotencyKey: pedido.id },
  });
  return {
    preferenceId: pref.id,
    // Com credenciais de teste o Mercado Pago devolve as duas URLs; init_point funciona nos dois casos.
    checkoutUrl: pref.init_point || pref.sandbox_init_point,
  };
}

/** Formato único de um pagamento do Mercado Pago, usado pelo resto do backend. */
function normalizar(p) {
  const pix = p.point_of_interaction?.transaction_data;
  return {
    id: String(p.id),
    status: p.status,                       // approved | pending | in_process | rejected | cancelled | refunded | charged_back ...
    statusDetalhe: p.status_detail,
    pedidoId: p.external_reference,
    valorCentavos: Math.round(Number(p.transaction_amount) * 100),
    moeda: p.currency_id,
    aprovadoEm: p.date_approved,
    metodo: p.payment_method_id,
    // Pix: QR Code e "copia e cola". Boleto: link do boleto.
    pix: pix?.qr_code ? { qrCode: pix.qr_code, qrCodeBase64: pix.qr_code_base64, link: pix.ticket_url } : null,
    boletoUrl: p.transaction_details?.external_resource_url || null,
  };
}

/** Busca o pagamento direto na API (nunca confiamos só no corpo do webhook). */
async function buscarPagamento(paymentId) {
  return normalizar(await new Payment(getClient()).get({ id: paymentId }));
}

/**
 * Cria o pagamento com os dados do formulário do Mercado Pago (Payment Brick) que roda no site.
 * O valor vem do pedido no banco, nunca do navegador.
 * @param {{ id: string, total_centavos: number }} pedido
 * @param {object} dados  formData do Brick, já validado (schemas.pagamento)
 */
async function criarPagamento(pedido, dados) {
  const issuer = dados.issuer_id ? Number(dados.issuer_id) : undefined;
  const p = await new Payment(getClient()).create({
    body: {
      transaction_amount: pedido.total_centavos / 100,
      description: `Pedido NeuraField #${pedido.id.slice(0, 8)}`,
      payment_method_id: dados.payment_method_id,
      token: dados.token,
      installments: dados.installments || 1,
      issuer_id: Number.isFinite(issuer) ? issuer : undefined,
      payer: dados.payer,
      external_reference: pedido.id,
      metadata: { pedido_id: pedido.id },
      notification_url: urlWebhook(),
      statement_descriptor: env.MP_STATEMENT_DESCRIPTOR,
    },
    // Repetir o mesmo envio (duplo clique, rede instável) não cobra duas vezes
    requestOptions: { idempotencyKey: `${pedido.id}:${dados.token || dados.payment_method_id}` },
  });
  return normalizar(p);
}

/** Só funciona enquanto o pagamento não foi aprovado (Pix aberto, cartão em análise). */
async function cancelarPagamento(id) {
  await new Payment(getClient()).cancel({ id });
}

/* ─── Assinaturas (cobrança recorrente no cartão) ─────────────────────────── */

const STATUS_ASSINATURA = { authorized: 'ativa', pending: 'pendente', paused: 'pausada', cancelled: 'cancelada' };

function normalizarAssinatura(a) {
  return {
    id: String(a.id),
    status: STATUS_ASSINATURA[a.status] || 'pendente',
    statusBruto: a.status,
    assinaturaId: String(a.external_reference || '').replace(/^sub:/, '') || null,
    proximaCobranca: a.next_payment_date || null,
    // Quanto o Mercado Pago está cobrando a cada ciclo (pode ser diferente do nosso se a troca de valor falhou)
    valor: a.auto_recurring?.transaction_amount != null ? Math.round(Number(a.auto_recurring.transaction_amount) * 100) : null,
    initPoint: a.init_point || null,
  };
}

/**
 * Cria a assinatura no Mercado Pago.
 * Com `cardTokenId` (formulário do site) ela já nasce autorizada e o Mercado Pago faz a primeira cobrança em
 * instantes. Sem token, nasce pendente e `initPoint` leva o cliente para autorizar na página do Mercado Pago.
 * O primeiro valor é o do pedido (pode ter desconto); depois da 1ª cobrança, `atualizarValorAssinatura` põe o valor cheio.
 */
async function criarAssinatura({ assinatura, pedido, email, cardTokenId }) {
  const a = await new PreApproval(getClient()).create({
    body: {
      reason: assinatura.descricao.slice(0, 250),
      external_reference: `sub:${assinatura.id}`,
      payer_email: email,
      ...(cardTokenId ? { card_token_id: cardTokenId, status: 'authorized' } : { status: 'pending' }),
      auto_recurring: {
        frequency: assinatura.ciclo === 'anual' ? 12 : 1,
        frequency_type: 'months',
        transaction_amount: pedido.total_centavos / 100,
        currency_id: 'BRL',
      },
      back_url: `${env.FRONTEND_URL}/pagamento/sucesso?pedido=${pedido.id}`,
    },
    requestOptions: { idempotencyKey: `sub:${assinatura.id}:${cardTokenId || 'link'}` },
  });
  return normalizarAssinatura(a);
}

async function buscarAssinatura(id) {
  return normalizarAssinatura(await new PreApproval(getClient()).get({ id }));
}

/** Troca o valor das próximas cobranças (ex.: depois da primeira, que teve desconto). */
async function atualizarValorAssinatura(id, centavos) {
  await new PreApproval(getClient()).update({ id, body: { auto_recurring: { transaction_amount: centavos / 100, currency_id: 'BRL' } } });
}

async function cancelarAssinatura(id) {
  await new PreApproval(getClient()).update({ id, body: { status: 'cancelled' } });
}

async function lerApi(caminho, params) {
  const r = await fetch(`https://api.mercadopago.com${caminho}${params ? `?${new URLSearchParams(params)}` : ''}`, {
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`${caminho} ${r.status}`);
  return r.json();
}

/**
 * Procura no Mercado Pago uma assinatura nossa já autorizada (a criação ficou sem resposta: nasceu ou não?). A busca deles
 * não tem filtro por referência na documentação, então quem confere é este código.
 */
async function procurarAssinatura(assinaturaId) {
  for (let offset = 0; offset < 1000; offset += 50) {
    const { results = [], paging = {} } = await lerApi('/preapproval/search',
      { status: 'authorized', limit: '50', offset: String(offset) });
    const achada = results.find((a) => String(a.external_reference) === `sub:${assinaturaId}`);
    if (achada) return normalizarAssinatura(achada);
    if (!results.length || offset + 50 >= (paging.total || 0)) break;
  }
  return null;
}

const normalizarCobranca = (c) => ({
  id: String(c.id), preapprovalId: c.preapproval_id ? String(c.preapproval_id) : null,
  paymentId: c.payment?.id ? String(c.payment.id) : null, statusPagamento: c.payment?.status || null,
  data: c.debit_date || c.date_created || null,
});

/** Uma cobrança automática da assinatura (tópico subscription_authorized_payment). */
const buscarCobrancaAssinatura = async (id) => normalizarCobranca(await lerApi(`/authorized_payments/${encodeURIComponent(id)}`));

/** Todas as cobranças de uma assinatura, da mais antiga para a mais nova (o Mercado Pago devolve no máximo 15 por vez). */
async function listarCobrancasAssinatura(preapprovalId) {
  const lista = [];
  for (let offset = 0; offset < 300; offset += 15) {
    const { results = [], paging = {} } = await lerApi('/authorized_payments/search',
      { preapproval_id: preapprovalId, limit: '15', offset: String(offset) });
    lista.push(...results.map(normalizarCobranca));
    if (!results.length || offset + 15 >= (paging.total || 0)) break;
  }
  return lista.sort((a, b) => new Date(a.data) - new Date(b.data));
}

/** Pagamentos feitos para um pedido avulso (Pix, boleto, cartão), do mais antigo para o mais novo. */
async function buscarPagamentosDoPedido(pedidoId) {
  const { results = [] } = await lerApi('/v1/payments/search',
    { external_reference: pedidoId, sort: 'date_created', criteria: 'asc', limit: '50' });
  return results.map(normalizar);
}

/**
 * Pagamentos recebidos desde `desde` (para a NeuraMetrics): valor cheio, taxas do Mercado Pago, quanto caiu
 * de fato na conta e por qual meio. Lê no máximo 2000 pagamentos (20 páginas de 100).
 * @returns {Promise<{ id: string, data: string, status: string, metodo: string, bruto: number, taxas: number,
 *   liquido: number, reembolsado: number }[]>}  valores em centavos
 */
async function listarPagamentos(desde) {
  const centavos = (v) => Math.round(Number(v || 0) * 100);
  const lista = [];
  for (let offset = 0; offset < 2000; offset += 100) {
    const q = new URLSearchParams({
      sort: 'date_created', criteria: 'desc', range: 'date_created',
      begin_date: desde.toISOString(), end_date: new Date().toISOString(), limit: '100', offset: String(offset),
    });
    const r = await fetch(`https://api.mercadopago.com/v1/payments/search?${q}`, {
      headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`payments/search ${r.status}`);
    const { results = [], paging = {} } = await r.json();
    for (const p of results) {
      const taxas = (p.fee_details || []).reduce((t, f) => t + centavos(f.amount), 0);
      const bruto = centavos(p.transaction_amount);
      lista.push({
        id: String(p.id), data: p.date_approved || p.date_created, status: p.status,
        metodo: p.payment_type_id === 'bank_transfer' ? 'pix' : p.payment_type_id || p.payment_method_id || 'outro',
        bruto, taxas,
        liquido: p.transaction_details?.net_received_amount != null
          ? centavos(p.transaction_details.net_received_amount) : bruto - taxas,
        reembolsado: centavos(p.transaction_amount_refunded),
      });
    }
    if (results.length < 100 || offset + 100 >= (paging.total || 0)) break;
  }
  return lista;
}

/**
 * Confere a assinatura do webhook (header x-signature).
 * Se MP_WEBHOOK_SECRET não estiver definido, a checagem é pulada — o pagamento ainda é
 * confirmado consultando a API, então uma notificação falsa não consegue aprovar um pedido.
 *
 * Sem prazo de validade de propósito: o SDK só entende o `ts` em segundos e a documentação do Mercado Pago mostra os
 * dois formatos (segundos e milissegundos); além disso, um aviso atrasado é legítimo (eles reenviam por dias).
 * Repetir um aviso não faz nada: o pagamento é relido na API e o processamento é idempotente.
 * @returns {boolean}
 */
function assinaturaValida(req, dataId) {
  if (!env.MP_WEBHOOK_SECRET) return true;
  try {
    WebhookSignatureValidator.validate({
      xSignature: req.headers['x-signature'],
      xRequestId: req.headers['x-request-id'],
      dataId,
      secret: env.MP_WEBHOOK_SECRET,
    });
    return true;
  } catch (err) {
    console.warn('⚠️  Webhook do Mercado Pago com assinatura inválida:', err.reason || err.message);
    return false;
  }
}

/** Traduz o status do Mercado Pago para o status do pedido. */
function statusDoPedido(statusMp) {
  return ({
    approved: 'pago',
    authorized: 'em_analise',
    in_process: 'em_analise',
    in_mediation: 'em_analise',
    pending: 'pendente',
    rejected: 'recusado',
    cancelled: 'cancelado',
    refunded: 'reembolsado',
    charged_back: 'reembolsado',
  })[statusMp] || 'pendente';
}

module.exports = {
  configurado, criarPreferencia, criarPagamento, buscarPagamento, assinaturaValida, statusDoPedido,
  cancelarPagamento, procurarAssinatura, criarAssinatura, buscarAssinatura, atualizarValorAssinatura, cancelarAssinatura, buscarCobrancaAssinatura,
  listarCobrancasAssinatura, buscarPagamentosDoPedido, listarPagamentos,
};
