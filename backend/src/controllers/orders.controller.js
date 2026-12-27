/** Pedidos do usuário e webhook do Mercado Pago. */
const db = require('../db');
const env = require('../config/env');
const orders = require('../services/orders.service');
const mp = require('../services/mercadopago.service');
const AppError = require('../utils/AppError');

exports.checkout = async (req, res) => {
  const { pedido, checkoutUrl } = await orders.criarCheckout(req.user, req.body.itens, { renovacao: req.body.renovacao });
  res.status(201).json({ pedido, checkoutUrl });
};

/** POST /pedidos/previa — valores e o que a compra muda na conta (troca de plano, dias que somam), sem criar pedido. */
exports.previa = async (req, res) => {
  res.json(await orders.previa(req.user, req.body.itens, { renovacao: req.body.renovacao }));
};

/** POST /pedidos/:id/desistir — desistência nos 7 primeiros dias: para as cobranças e abre o chamado do reembolso. */
exports.desistir = async (req, res) => {
  res.json({ pedido: await orders.desistir(req.user, req.valid.params.id, req.body.motivo) });
};

/** POST /pedidos/:id/pagar — formulário do Mercado Pago dentro do site (cartão, Pix, boleto). */
exports.pagar = async (req, res) => {
  res.json(await orders.pagar(req.user, req.valid.params.id, req.body));
};

/** POST /pedidos/:id/simular — só com PAGAMENTO_SIMULADO=true fora de produção. */
exports.simular = async (req, res) => {
  res.json({ pedido: await orders.simularPagamento(req.user, req.valid.params.id) });
};

/** GET /pagamentos/config — o que o checkout do site pode mostrar (só dados públicos). */
exports.config = (req, res) => {
  res.json({
    publicKey: env.MP_PUBLIC_KEY || null,
    configurado: mp.configurado(),
    simulado: orders.simulado() && !mp.configurado(),
    descontoPrimeiraCompra: env.DESCONTO_PRIMEIRA_COMPRA,
  });
};

/** GET /pedidos/desconto — % de desconto que a conta logada ainda tem (0 se já comprou antes). */
exports.desconto = async (req, res) => {
  res.json({ percentual: await orders.percentualDesconto(req.user.id) });
};

exports.assinaturas = async (req, res) => {
  res.json({ assinaturas: await orders.listarAssinaturas(req.user.id) });
};

exports.cancelarAssinatura = async (req, res) => {
  res.json({ assinatura: await orders.cancelarAssinatura(req.user, req.valid.params.id) });
};

exports.listar = async (req, res) => {
  res.json({ pedidos: await orders.listarDoUsuario(req.user.id) });
};

/**
 * GET /pedidos/:id?payment_id=123
 * Enquanto o pedido não está pago, conferimos no Mercado Pago (o pagamento avulso ou as cobranças da assinatura):
 * o acesso é liberado mesmo que o aviso (webhook) se perca. A tela de retorno manda o payment_id.
 */
exports.detalhe = async (req, res) => {
  const paymentId = String(req.query.payment_id || '').trim();
  res.json({ pedido: await orders.buscarDoUsuario(req.user.id, req.valid.params.id, { paymentId }) });
};

/**
 * POST /pagamentos/webhook — chamado pelo Mercado Pago (sem login).
 * Responde 200 rápido; o Mercado Pago reenvia se receber erro.
 */
exports.webhook = async (req, res) => {
  const tipo = req.body?.type || req.query.type || req.query.topic;
  const dataId = String(req.query['data.id'] || req.body?.data?.id || req.query.id || '');

  // payment: pagamento avulso ou cobrança de assinatura; subscription_*: assinaturas (cobrança automática)
  const TIPOS = ['payment', 'subscription_authorized_payment', 'subscription_preapproval'];
  if (!TIPOS.includes(tipo) || !dataId) return res.sendStatus(200);   // outros eventos são ignorados
  if (!mp.assinaturaValida(req, dataId)) return res.sendStatus(401);
  if (!mp.configurado()) throw new AppError('Pagamentos não configurados', 503);

  const eventoId = String(req.headers['x-request-id'] || `${tipo}:${dataId}:${req.body?.action || ''}`);
  // Registro de auditoria. O processamento em si é idempotente (aplicarPagamento).
  await db.query(
    `INSERT INTO payment_events (gateway, evento_id, tipo, recurso_id, payload)
     VALUES ('mercadopago', $1, $2, $3, $4) ON CONFLICT (gateway, evento_id) DO NOTHING`,
    [eventoId, tipo, dataId, JSON.stringify({ query: req.query, body: req.body })]);

  try {
    if (tipo === 'payment') await orders.processarPagamento(await mp.buscarPagamento(dataId));
    else if (tipo === 'subscription_authorized_payment') await orders.processarCobrancaAutorizada(dataId);
    else await orders.sincronizarAssinatura(dataId);
    await db.query(`UPDATE payment_events SET processado_em = now() WHERE gateway = 'mercadopago' AND evento_id = $1`, [eventoId]);
  } catch (err) {
    // Pagamento que não existe no Mercado Pago (ex.: "Simular notificação" do painel, que manda um id de mentira):
    // não adianta tentar de novo, então responde 200 e só registra no log.
    if (err?.status === 404 || err?.error === 'not_found' || /not.?found|não encontrad/i.test(err?.message || '')) {
      console.warn(`⚠️  Webhook do Mercado Pago para ${tipo} ${dataId} que não existe (simulação?). Ignorado.`);
      return res.sendStatus(200);
    }
    // 500 → o Mercado Pago tenta de novo mais tarde
    console.error('❌ Erro ao processar webhook', dataId, err.message);
    return res.sendStatus(500);
  }
  res.sendStatus(200);
};
