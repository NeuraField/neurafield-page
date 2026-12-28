/**
 * Prepara um ambiente de teste completo, sem internet e sem Neon:
 *   - PostgreSQL real em memória (PGlite) com todas as migrations aplicadas;
 *   - Mercado Pago simulado (nenhuma chamada sai do computador);
 *   - API rodando numa porta livre.
 */
process.env.NODE_ENV = 'test';
process.env.EMAIL_CHECK_MX = 'false';
process.env.JWT_SECRET = 'segredo-de-teste';
process.env.ADMIN_EMAILS = 'chefe@example.com';
// Desconto de primeira compra desligado por padrão (assinaturas.test.js liga para testar)
process.env.DESCONTO_PRIMEIRA_COMPRA = '0';

const { PGlite } = require('@electric-sql/pglite');
const db = require('../../src/db');
const { migrate } = require('../../src/db/migrate');
const mp = require('../../src/services/mercadopago.service');

function pgliteDriver(pg) {
  const adapt = (r) => ({ rows: r.rows, rowCount: r.affectedRows || r.rows.length });
  // Sem parâmetros usa exec, que aceita vários comandos (como os arquivos de migration)
  const run = async (q, text, params) => {
    if (params?.length) return adapt(await q.query(text, params));
    const res = await q.exec(text);
    return adapt(res[res.length - 1] || { rows: [] });
  };
  return {
    query: (text, params) => run(pg, text, params),
    exec: (text) => run(pg, text),
    transaction: (fn) => pg.transaction((tx) => fn({ query: (text, params) => run(tx, text, params) })),
    end: () => pg.close(),
  };
}

/** Pagamentos "aprovados" pelo Mercado Pago falso: { [paymentId]: pagamento } */
const pagamentosFalsos = new Map();
/** Assinaturas (preapproval) e cobranças automáticas (authorized_payments) do Mercado Pago falso */
const assinaturasFalsas = new Map();
const cobrancasFalsas = new Map();

async function iniciar() {
  db.useDriver(pgliteDriver(new PGlite()));
  await migrate({ log: () => {} });

  mp.configurado = () => true;
  mp.criarPreferencia = async (pedido) => ({
    preferenceId: `pref-${pedido.id}`,
    checkoutUrl: `https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref-${pedido.id}`,
  });
  // Formulário do Mercado Pago no site: token "recusar" = cartão recusado; Pix fica pendente; o resto aprova.
  mp.criarPagamento = async (pedido, dados) => {
    const id = String(9000 + pagamentosFalsos.size);
    const pix = dados.payment_method_id === 'pix';
    const p = {
      id, pedidoId: pedido.id, valorCentavos: pedido.total_centavos, moeda: 'BRL', metodo: dados.payment_method_id,
      status: dados.token === 'recusar' ? 'rejected' : pix ? 'pending' : 'approved',
      statusDetalhe: dados.token === 'recusar' ? 'cc_rejected_insufficient_amount' : 'accredited',
      pix: pix ? { qrCode: '000201-pix-copia-e-cola', qrCodeBase64: 'iVBORw0KGgo=', link: 'https://mp/pix' } : null,
      boletoUrl: null,
    };
    pagamentosFalsos.set(id, p);
    return p;
  };
  // Assinatura: cartão "recusar" é recusado; com cartão nasce autorizada; sem cartão, pendente (link do Mercado Pago)
  mp.criarAssinatura = async ({ assinatura, pedido, cardTokenId }) => {
    if (cardTokenId === 'recusar') throw Object.assign(new Error('cc_rejected_other_reason'), { status: 400 });
    const a = {
      id: `pre-${assinatura.id}`, assinaturaId: assinatura.id, proximaCobranca: null, valor: pedido.total_centavos,
      status: cardTokenId ? 'ativa' : 'pendente', statusBruto: cardTokenId ? 'authorized' : 'pending',
      initPoint: `https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=pre-${assinatura.id}`,
    };
    assinaturasFalsas.set(a.id, a);
    return a;
  };
  mp.buscarAssinatura = async (id) => {
    const a = assinaturasFalsas.get(String(id));
    if (!a) throw new Error('assinatura não encontrada');
    return a;
  };
  mp.procurarAssinatura = async (assinaturaId) =>
    [...assinaturasFalsas.values()].find((a) => a.assinaturaId === assinaturaId && a.status === 'ativa') || null;
  mp.cancelarPagamento = async (id) => Object.assign(pagamentosFalsos.get(String(id)), { status: 'cancelled' });
  mp.atualizarValorAssinatura = async (id, centavos) => { assinaturasFalsas.get(String(id)).valor = centavos; };
  mp.cancelarAssinatura = async (id) => Object.assign(assinaturasFalsas.get(String(id)), { status: 'cancelada', statusBruto: 'cancelled' });
  mp.buscarCobrancaAssinatura = async (id) => {
    const c = cobrancasFalsas.get(String(id));
    if (!c) throw new Error('cobrança não encontrada');
    return c;
  };
  // Conferência: o que o Mercado Pago tem registrado, mesmo que o aviso (webhook) nunca tenha chegado
  mp.listarCobrancasAssinatura = async (id) => {
    const lista = [...cobrancasFalsas.values()].filter((c) => c.preapprovalId === id);
    const vistos = new Set(lista.map((c) => c.paymentId));
    const ref = `sub:${assinaturasFalsas.get(String(id))?.assinaturaId}`;
    for (const p of pagamentosFalsos.values()) if (p.pedidoId === ref && !vistos.has(p.id)) lista.push({ id: `inv-${p.id}`, preapprovalId: id, paymentId: p.id });
    return lista.map((c) => ({ ...c, statusPagamento: pagamentosFalsos.get(c.paymentId)?.status }));
  };
  mp.buscarPagamentosDoPedido = async (pedidoId) => [...pagamentosFalsos.values()].filter((p) => p.pedidoId === pedidoId);
  mp.buscarPagamento = async (id) => {
    const p = pagamentosFalsos.get(String(id));
    if (!p) throw new Error('pagamento não encontrado');
    return p;
  };

  const app = require('../../src/app');
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  async function api(method, path, { body, token, headers } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data };
  }

  /** Espera algo que a API faz sem segurar a resposta (e-mail, registro). */
  async function espera(fn) {
    for (let i = 0; i < 100; i += 1) {
      if (await fn()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('não aconteceu em 2 segundos');
  }

  return {
    api,
    espera,
    url: (path) => base + path,
    db,
    /** Confirma o e-mail da conta (cargo de dono, contas da NF e teste grátis exigem). */
    confirmarEmail: (email) => db.query('UPDATE users SET email_verificado = true WHERE email = $1', [email.toLowerCase()]),
    pagamentosFalsos,
    assinaturasFalsas,
    cobrancasFalsas,
    /**
     * Paga um pedido de assinatura como no site: cartão no formulário → assinatura no Mercado Pago →
     * o Mercado Pago faz a 1ª cobrança e avisa pelo webhook. Devolve o pedido atualizado.
     */
    async pagarAssinatura(token, pedidoId, cartao = { payment_method_id: 'visa', token: 'tok-ok', installments: 1, payer: { email: 'pagador@example.com' } }) {
      const p = await api('POST', `/pedidos/${pedidoId}/pagar`, { token, body: cartao });
      if (p.status !== 200) return p;
      const { rows } = await db.query('SELECT o.total_centavos, o.subscription_id FROM orders o WHERE o.id = $1', [pedidoId]);
      const id = `cob-${pagamentosFalsos.size + 1}`;
      pagamentosFalsos.set(id, { id, status: 'approved', pedidoId: `sub:${rows[0].subscription_id}`, valorCentavos: rows[0].total_centavos, moeda: 'BRL' });
      await api('POST', `/pagamentos/webhook?data.id=${id}&type=payment`, { body: { type: 'payment', data: { id } } });
      return api('GET', `/pedidos/${pedidoId}`, { token });
    },
    async encerrar() { await new Promise((r) => server.close(r)); await db.close(); },
  };
}

module.exports = { iniciar };
