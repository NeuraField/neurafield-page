/**
 * Integração com o Mercado Pago (Checkout Pro).
 *
 * Fluxo:
 *   1. POST /pedidos/checkout cria o pedido no banco e uma "preferência" aqui;
 *   2. o frontend redireciona o usuário para `checkoutUrl` (página do Mercado Pago);
 *   3. o Mercado Pago chama POST /pagamentos/webhook quando o pagamento muda de status
 *      e devolve o usuário para FRONTEND_URL/pagamento/{sucesso|pendente|falha}.
 *
 * Só preencha MP_ACCESS_TOKEN (e MP_WEBHOOK_SECRET) no .env — nada mais precisa mudar.
 * Use as credenciais de TESTE (TEST-...) até validar tudo.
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

/** Busca o pagamento direto na API (nunca confiamos só no corpo do webhook). */
async function buscarPagamento(paymentId) {
  const p = await new Payment(getClient()).get({ id: paymentId });
  return {
    id: String(p.id),
    status: p.status,                       // approved | pending | in_process | rejected | cancelled | refunded | charged_back ...
    statusDetalhe: p.status_detail,
    pedidoId: p.external_reference,
    valorCentavos: Math.round(Number(p.transaction_amount) * 100),
    moeda: p.currency_id,
    aprovadoEm: p.date_approved,
  };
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

module.exports = { configurado, criarPreferencia, buscarPagamento, assinaturaValida, statusDoPedido };
