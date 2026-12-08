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

  return {
    api,
    url: (path) => base + path,
    db,
    pagamentosFalsos,
    async encerrar() { await new Promise((r) => server.close(r)); await db.close(); },
  };
}

module.exports = { iniciar };
