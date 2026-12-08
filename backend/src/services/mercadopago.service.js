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
 * Só preencha MP_ACCESS_TOKEN, MP_PUBLIC_KEY e MP_WEBHOOK_SECRET no .env — nada mais precisa mudar.
 * Use as credenciais de TESTE até validar tudo.
 */
const { MercadoPagoConfig, Preference, Payment, WebhookSignatureValidator } = require('mercadopago');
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
      items: itens.map((i) => ({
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

/**
 * Confere a assinatura do webhook (header x-signature).
 * Se MP_WEBHOOK_SECRET não estiver definido, a checagem é pulada — o pagamento ainda é
 * confirmado consultando a API, então uma notificação falsa não consegue aprovar um pedido.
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
      toleranceSeconds: 10 * 60,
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

module.exports = { configurado, criarPreferencia, criarPagamento, buscarPagamento, assinaturaValida, statusDoPedido };
