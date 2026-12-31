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
 *     seguintes viram pedidos de renovação. A validade do acesso é sempre refeita por acesso.service;
 *   - cancelar para as próximas cobranças; o acesso continua até o fim do período pago;
 *   - comprar outro plano (ou o mesmo item) cancela a assinatura antiga assim que o pagamento novo é aprovado;
 *   - se um aviso se perder, `conferirAssinatura` lê tudo de novo no MP (tela do checkout e cobranca.service, todo dia).
 * Compra por período (renovacao 'avulsa'): o mesmo item, pago com Pix, boleto ou cartão, sem renovar sozinho.
 * Desconto de primeira compra (DESCONTO_PRIMEIRA_COMPRA %): só para quem nunca teve um pedido pago, só na 1ª cobrança.
 * Comissão de quem indicou (indicacoes.service): registrada junto com o pagamento da primeira compra do cliente.
 */
const db = require('../db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const mp = require('./mercadopago.service');
const ativacao = require('./ativacao.service');
const acesso = require('./acesso.service');
const beneficios = require('./beneficios.service');
const indicacoes = require('./indicacoes.service');
const avisos = require('./avisosPagamento.service');
const users = require('../repositories/users.repo');

/** Modo de teste sem credenciais (PAGAMENTO_SIMULADO=true). Nunca vale em produção. */
const simulado = () => env.PAGAMENTO_SIMULADO && !env.isProd;

const PRAZO = { mensal: '1 month', anual: '1 year' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const recorrente = (ciclo) => ciclo === 'mensal' || ciclo === 'anual';
const reais = (centavos) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const semMarca = (descricao) => descricao.replace(/^NeuraField: /, '');

/** Direito de desistir (CDC, art. 49): até o fim do 7º dia depois do pagamento, no horário de Brasília (UTC-3). */
function limiteDesistencia(pagoEm) {
  const TRES_HORAS = 3 * 60 * 60 * 1000;
  const dia = Math.floor((new Date(pagoEm) - TRES_HORAS) / acesso.DIA);
  return new Date((dia + 8) * acesso.DIA + TRES_HORAS - 1);
}

/** % de desconto que a conta ainda tem direito (primeira compra = nenhum pedido pago antes). */
async function percentualDesconto(userId, q = db) {
  if (!env.DESCONTO_PRIMEIRA_COMPRA) return 0;
  const { rows: [u] } = await q.query(
    'SELECT email, EXISTS (SELECT 1 FROM orders WHERE user_id = $1 AND pago_em IS NOT NULL) AS comprou FROM users WHERE id = $1', [userId]);
  // Excluir a conta e voltar com o mesmo e-mail não dá uma segunda "primeira compra"
  if (!u || u.comprou || await beneficios.usado(u.email, ['desconto'], q)) return 0;
  return env.DESCONTO_PRIMEIRA_COMPRA;
}

/** Pedido com o que a tela precisa saber: se é renovação e se a desistência já foi pedida. */
const PEDIDO = `SELECT o.*, (s.id IS NOT NULL AND s.pedido_inicial_id <> o.id) AS renovacao,
    EXISTS (SELECT 1 FROM support_tickets t WHERE t.conversa_id = 'desistencia-' || o.id) AS desistencia
  FROM orders o LEFT JOIN subscriptions s ON s.id = o.subscription_id`;

const podeDesistir = (o) => o.status === 'pago' && !o.renovacao && !o.desistencia && o.total_centavos > 0
  && limiteDesistencia(o.pago_em) > new Date();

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
  // Assinatura com o cartão aceito, esperando o Mercado Pago fazer a 1ª cobrança (pode levar até 1 hora)
  cobrando: o.status === 'pendente' && o.gateway_status === 'assinatura_authorized',
  // Motivo do Mercado Pago (cc_rejected_...), para a tela explicar o que fazer
  recusa: o.status === 'recusado' ? String(o.gateway_status || '').split(':')[1] || '' : null,
  desistirAte: podeDesistir(o) ? limiteDesistencia(o.pago_em) : null,
  desistencia: Boolean(o.desistencia),
  itens: itens.map((i) => ({
    tipo: i.tipo, slug: i.slug, descricao: i.descricao, ciclo: i.ciclo,
    quantidade: i.quantidade, precoUnit: i.preco_unit_centavos, ativacao: i.ativacao || null,
  })),
});

/**
 * Converte o carrinho ({ tipo, slug, ciclo, quantidade }) em itens com preço do banco.
 * @param {{ renovacao?: 'automatica' | 'avulsa', previa?: boolean }} opcoes  previa = só para mostrar (não exige a conta gerenciada)
 */
async function montarItens(carrinho, { renovacao = 'automatica', previa = false } = {}) {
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
        slug: plano.slug, nome: plano.nome, preco_mensal: plano.preco_mensal_centavos,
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
        slug: produto.slug, nome: produto.nome,
        descricao: produto.nome, preco_unit_centavos: produto.preco_centavos,
        // NeuraBot / NeuraWave: conta que o produto vai gerenciar (obrigatória para eles)
        ativacao: previa ? null : ativacao.validar(produto.slug, item.ativacao),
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
  if (renovacao === 'avulsa') {
    for (const i of recorrentes) i.descricao = `${i.tipo === 'plano' ? 'Plano ' : ''}${i.nome}, ${i.ciclo === 'anual' ? '1 ano' : '1 mês'}`;
  }
  return itens;
}

/**
 * Assinaturas da conta que esta compra torna desnecessárias: outro plano, o mesmo item, ou um produto que o plano novo
 * já inclui. Assinatura com mais de um item só entra se todos estiverem cobertos.
 */
async function assinaturasCobertas(q, userId, itens, exceto = null) {
  const { rows } = await q.query(
    `SELECT s.*, o.status AS status_inicial, o.pago_em AS pago_inicial,
            json_agg(json_build_object('id', COALESCE(oi.plan_id, oi.product_id), 'tipo', oi.tipo, 'slug', pr.slug)) AS itens
       FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN products pr ON pr.id = oi.product_id
      WHERE s.user_id = $1 AND s.status <> 'cancelada' AND s.id IS DISTINCT FROM $2::uuid GROUP BY s.id, o.id`, [userId, exceto]);
  const plano = itens.find((i) => i.tipo === 'plano');
  const incluidos = plano && users.PLANOS_COM_PRODUTOS.includes(plano.slug) ? users.PRODUTOS_NEURAFLOW : [];
  const produtos = new Set(itens.map((i) => i.product_id));
  return rows.filter((s) => s.itens.every((i) => (i.tipo === 'plano' ? plano : produtos.has(i.id) || incluidos.includes(i.slug))));
}

const emDias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/**
 * O que esta compra faz com o que a conta já tem, em frases prontas para a tela. `bloqueio` = não deixa comprar
 * (o cliente pagaria duas vezes pela mesma coisa).
 */
async function situacao(userId, itens, renovacao) {
  const { plano, produtos } = await acesso.calcular(userId);
  const agora = new Date();
  const atual = plano && plano.fim > agora ? plano : null;
  const falta = (fim) => fim && fim - agora > acesso.PERTO_DO_FIM;
  const cobertas = await assinaturasCobertas(db, userId, itens);
  const frases = [];
  let bloqueio = null;

  for (const i of itens.filter((x) => recorrente(x.ciclo))) {
    const fim = i.tipo === 'plano' ? (atual?.slug === i.slug ? atual.fim : null) : produtos.get(i.product_id)?.fim;
    const iguais = cobertas.filter((s) => s.status === 'ativa' && s.itens.some((x) => x.id === (i.plan_id || i.product_id)));
    if (iguais.some((s) => !s.pago_inicial && s.status_inicial === 'pendente')) {
      bloqueio = 'O Mercado Pago ainda está fazendo a primeira cobrança deste item no seu cartão. Acompanhe em Pedidos e pagamentos.';
    } else if (renovacao === 'automatica' && falta(fim) && iguais.some((s) => s.pago_inicial && s.ciclo === i.ciclo)) {
      bloqueio = `Sua assinatura já renova sozinha, e o que você pagou vale até ${dataBR(fim)}. Não precisa pagar de novo.`;
    } else if (i.tipo === 'produto' && falta(atual?.fim) && users.PLANOS_COM_PRODUTOS.includes(atual.slug)
      && users.PRODUTOS_NEURAFLOW.includes(i.slug)) {
      bloqueio = `Seu plano ${atual.nome} já inclui ${i.nome} até ${dataBR(atual.fim)}. Não precisa pagar de novo.`;
    }
    if (fim > agora) frases.push(`Você já tem ${i.nome} pago até ${dataBR(fim)}. Esta compra soma mais ${i.ciclo === 'anual' ? '1 ano' : '1 mês'}.`);
    if (i.tipo === 'plano' && atual && atual.slug !== i.slug) {
      const faltam = Math.floor((atual.fim - agora) / acesso.DIA);
      const viram = Math.floor(acesso.converter(atual.fim - agora, atual.preco, i.preco_mensal) / acesso.DIA);
      if (faltam > 0 && viram > 0) {
        frases.push(`O plano ${i.nome} passa a valer na hora. Os ${emDias(faltam)} que faltam do ${atual.nome} viram ${emDias(viram)} do ${i.nome}, somados ao período que você está pagando.`);
      }
    }
  }
  for (const s of cobertas.filter((x) => x.pago_inicial)) {
    frases.push(`Sua assinatura antiga (${semMarca(s.descricao)}) é cancelada quando este pagamento for aprovado. Você não paga as duas.`);
  }
  return { bloqueio, avisos: bloqueio ? [] : frases };
}

/** Resumo antes de criar o pedido: valores e o que muda na conta. */
async function previa(usuario, carrinho, { renovacao = 'automatica' } = {}) {
  const itens = await montarItens(carrinho, { renovacao, previa: true });
  const subtotal = itens.reduce((t, i) => t + i.preco_unit_centavos * i.quantidade, 0);
  const percentual = await percentualDesconto(usuario.id);
  const desconto = Math.floor((subtotal * percentual) / 100);
  return { subtotal, percentual, desconto, total: subtotal - desconto, ...await situacao(usuario.id, itens, renovacao) };
}

/**
 * Cria o pedido + preferência no Mercado Pago.
 * Devolve o pedido (o site abre /checkout/:id com o formulário de pagamento) e a URL do Checkout Pro (reserva).
 */
async function criarCheckout(usuario, carrinho, { renovacao = 'automatica' } = {}) {
  if (!mp.configurado() && !simulado()) {
    throw new AppError('Pagamentos ainda não estão configurados. Defina MP_ACCESS_TOKEN no .env do backend.', 503);
  }
  const itens = await montarItens(carrinho, { renovacao });
  const { bloqueio } = await situacao(usuario.id, itens, renovacao);
  if (bloqueio) throw new AppError(bloqueio, 409);
  const subtotal = itens.reduce((s, i) => s + i.preco_unit_centavos * i.quantidade, 0);
  const desconto = Math.floor((subtotal * await percentualDesconto(usuario.id)) / 100);
  const total = subtotal - desconto;
  // Por período ('avulsa'): sem linha em subscriptions, o pedido segue como compra única (Pix, boleto ou cartão)
  const ciclo = renovacao === 'automatica' && recorrente(itens[0].ciclo) ? itens[0].ciclo : null;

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

/** O que o Mercado Pago disse, com o motivo da recusa junto ("rejected:cc_rejected_..."). */
const statusBruto = (p) => (p.status === 'rejected' && p.statusDetalhe ? `${p.status}:${p.statusDetalhe}` : p.status);

/**
 * Aplica o resultado de um pagamento ao pedido. Chamado pelo webhook, pela tela de retorno e pela conferência diária.
 * E-mails e cancelamentos no Mercado Pago ficam para depois do commit: falha neles nunca desfaz o pagamento.
 * @param {{ id, status, statusDetalhe, pedidoId, valorCentavos, moeda }} pagamento  (de mp.buscarPagamento)
 */
async function aplicarPagamento(pagamento) {
  if (!pagamento.pedidoId) return null;
  const novoStatus = mp.statusDoPedido(pagamento.status);
  const depois = [];

  const resultado = await db.transaction(async (tx) => {
    // FOR UPDATE: dois avisos simultâneos do mesmo pagamento não liberam o produto duas vezes
    const { rows } = await tx.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [pagamento.pedidoId]);
    const pedido = rows[0];
    if (!pedido) return null;
    const numero = pedido.id.slice(0, 8);

    // O pedido já foi pago por OUTRO pagamento (ex.: gerou o Pix, pagou no cartão e depois pagou o Pix também).
    // O dinheiro a mais precisa voltar; estornar esse segundo pagamento não pode tirar o acesso de quem pagou certo.
    if (pedido.pago_em && pedido.gateway_payment_id !== pagamento.id) {
      if (novoStatus === 'pago') {
        depois.push(() => avisos.alertarEquipe(`duplicado:${pagamento.id}`, 'pagamento em dobro, devolva ao cliente',
          `O pedido #${numero} já estava pago e recebeu outro pagamento de ${reais(pagamento.valorCentavos)} (nº ${pagamento.id} no Mercado Pago). Devolva esse segundo pagamento pelo painel do Mercado Pago. O acesso do cliente não muda.`));
      }
      return pedido;
    }

    // Compra avulsa com mais de uma tentativa: a recusa (ou o vencimento) de uma antiga não vale para a que está em andamento
    if (!pedido.subscription_id && ['recusado', 'cancelado'].includes(novoStatus)
      && pedido.gateway_payment_id && pedido.gateway_payment_id !== pagamento.id) return pedido;
    // O cartão foi trocado: a recusa do cartão antigo, repetida, não vale para o novo
    if (novoStatus === 'recusado' && pedido.gateway_payment_id === pagamento.id && /^assinatura_/.test(pedido.gateway_status)) return pedido;
    // Um pedido já pago só muda para reembolsado. Disputa aberta no Mercado Pago não tira o acesso, mas fica anotada: segura a comissão
    if (pedido.status === 'pago' && novoStatus !== 'reembolsado') {
      if (['in_mediation', 'approved'].includes(pagamento.status) && pedido.gateway_status !== pagamento.status) {
        await tx.query('UPDATE orders SET gateway_status = $2 WHERE id = $1', [pedido.id, pagamento.status]);
      }
      return pedido;
    }
    if (pedido.status === novoStatus && (novoStatus !== 'recusado' || pedido.gateway_payment_id === pagamento.id)) return pedido;

    if (novoStatus === 'pago' && (pagamento.valorCentavos !== pedido.total_centavos || pagamento.moeda !== pedido.moeda)) {
      await tx.query(`UPDATE orders SET status = 'em_analise', gateway_payment_id = $2, gateway_status = $3 WHERE id = $1`,
        [pedido.id, pagamento.id, `valor_divergente:${pagamento.status}`]);
      depois.push(() => avisos.alertarEquipe(`divergente:${pagamento.id}`, 'valor pago diferente do pedido',
        `O pedido #${numero} é de ${reais(pedido.total_centavos)}, mas o pagamento nº ${pagamento.id} foi de ${reais(pagamento.valorCentavos)}. O acesso não foi liberado: confira no painel do Mercado Pago e fale com o cliente.`));
      return { ...pedido, status: 'em_analise' };
    }

    const { rows: [atualizado] } = await tx.query(
      `UPDATE orders SET status = $2::text, gateway_payment_id = $3, gateway_status = $4,
         pago_em = CASE WHEN $2::text = 'pago' THEN COALESCE(pago_em, now()) ELSE pago_em END
       WHERE id = $1 RETURNING *`,
      [pedido.id, novoStatus, pagamento.id, statusBruto(pagamento)]);

    if (novoStatus === 'pago') depois.push(...await aoPagar(tx, atualizado));
    if (novoStatus === 'reembolsado') depois.push(...await aoReembolsar(tx, atualizado));
    // Cartão que ficou "em análise" e foi recusado depois: a pessoa já saiu da tela
    if (novoStatus === 'recusado' && pedido.status === 'em_analise' && !pedido.subscription_id) {
      depois.push(() => avisarRecusa(atualizado, pagamento, { primeira: true }));
    }
    return atualizado;
  });

  await Promise.allSettled(depois.map((fn) => fn()));
  return resultado;
}

const itensDoPedido = async (q, pedidoIds) => (await q.query(
  `SELECT oi.*, COALESCE(pl.slug, pr.slug) AS slug, COALESCE(pl.nome, pr.nome) AS nome FROM order_items oi
     LEFT JOIN plans pl ON pl.id = oi.plan_id LEFT JOIN products pr ON pr.id = oi.product_id
   WHERE oi.order_id = ANY($1::uuid[])`, [[pedidoIds].flat()])).rows;

/** Comissão de quem trouxe o cliente. Um erro aqui volta só até o SAVEPOINT: nunca desfaz o pagamento nem o reembolso. */
async function acertarComissao(tx, pedido, acertar) {
  await tx.query('SAVEPOINT comissao');
  try {
    await acertar(tx, pedido, limiteDesistencia);
    await tx.query('RELEASE SAVEPOINT comissao');
    return [];
  } catch (err) {
    await tx.query('ROLLBACK TO SAVEPOINT comissao');
    return [() => avisos.alertarEquipe(`comissao:${pedido.status}:${pedido.id}`, 'comissão não registrada',
      `O ${pedido.status === 'pago' ? 'pagamento' : 'reembolso'} do pedido #${pedido.id.slice(0, 8)} deu certo, mas o site não conseguiu registrar a comissão de quem indicou (${err.message}). Se o cliente veio por um link de indicação, acerte essa comissão à parte.`)];
  }
}

/** Pedido pago: libera o que foi comprado e aposenta as assinaturas que ele substitui. Devolve o que fazer após o commit. */
async function aoPagar(tx, pedido) {
  const itens = await itensDoPedido(tx, pedido.id);
  await acesso.atualizar(tx, pedido);
  for (const i of itens) {
    // A conta informada na compra passa a ser a conta gerenciada pelo produto no NeuraManager
    if (i.ativacao) await ativacao.salvar(tx, pedido.user_id, i.slug, i.ativacao);
  }
  const { rows: [sub] } = await tx.query('SELECT * FROM subscriptions WHERE id = $1', [pedido.subscription_id]);
  const renovacao = Boolean(sub) && sub.pedido_inicial_id !== pedido.id;
  const comissao = renovacao ? [] : await acertarComissao(tx, pedido, indicacoes.registrarVenda);   // antes de marcar que a pessoa já comprou
  const { rows: [conta] } = await tx.query('SELECT email, ativo FROM users WHERE id = $1', [pedido.user_id]);
  if (conta.ativo) await beneficios.registrar(conta.email, 'desconto', tx);
  if (renovacao) return [];   // não troca nada nem manda comprovante de contratação

  // 1ª cobrança que só passou depois de a assinatura ser cancelada: soma o tempo pago, mas não derruba a que a pessoa usa
  const antigas = sub?.status === 'cancelada' ? [] : await assinaturasCobertas(tx, pedido.user_id, itens, pedido.subscription_id);
  await tx.query(`UPDATE subscriptions SET status = 'cancelada', cancelada_em = now(), updated_at = now() WHERE id = ANY($1::uuid[])`,
    [antigas.map((s) => s.id)]);
  // Tentativas que ficaram pelo caminho (cartão recusado, checkout abandonado) não podem mais ser pagas por engano
  await tx.query(`UPDATE orders SET status = 'cancelado' WHERE id = ANY($1::uuid[]) AND pago_em IS NULL AND status IN ('pendente', 'recusado')`,
    [antigas.map((s) => s.pedido_inicial_id)]);
  return [
    ...comissao,
    ...antigas.map((s) => () => cancelarNoGateway(s)),
    () => avisarCompra(pedido, itens, sub, antigas.filter((s) => s.pago_inicial).map((s) => semMarca(s.descricao))),
  ];
}

/** Dinheiro devolvido (reembolso ou contestação): tira só o que este pagamento deu e nunca mais cobra a assinatura. */
async function aoReembolsar(tx, pedido) {
  const { rows: [sub] } = await tx.query(
    `UPDATE subscriptions SET status = 'cancelada', cancelada_em = COALESCE(cancelada_em, now()), updated_at = now()
     WHERE id = $1 RETURNING *`, [pedido.subscription_id]);
  if (pedido.pago_em) await acesso.atualizar(tx, pedido, { exato: true });
  const comissao = await acertarComissao(tx, pedido, indicacoes.passarAdiante);
  const itens = await itensDoPedido(tx, pedido.id);
  return [
    ...comissao,
    ...(sub && !sub.gateway_cancelada_em ? [() => cancelarNoGateway(sub)] : []),
    () => avisos.paraCliente(`reembolso:${pedido.id}`, pedido.user_id, (u) => avisos.email.enviarReembolso(u, {
      descricao: itens.map((i) => i.descricao).join(', '), valor: pedido.total_centavos, assinatura: Boolean(sub) })),
  ];
}

/** Cancela no Mercado Pago. Devolve false se não deu (a conferência diária tenta de novo enquanto gateway_cancelada_em estiver vazio). */
async function cancelarNoMP(sub) {
  if (sub.gateway_preapproval_id && mp.configurado()) {
    try { await mp.cancelarAssinatura(sub.gateway_preapproval_id); }
    catch (err) {
      // Cancelar duas vezes também dá erro: só é problema se ela continuar viva lá
      const la = await mp.buscarAssinatura(sub.gateway_preapproval_id).catch(() => null);
      if (la?.status !== 'cancelada') {
        console.error(`❌ Não foi possível cancelar a assinatura ${sub.id} no Mercado Pago:`, err.message);
        return false;
      }
    }
  }
  await db.query('UPDATE subscriptions SET gateway_cancelada_em = now() WHERE id = $1', [sub.id]);
  return true;
}

/** Cancelamento que ninguém está olhando na tela: se falhar, a equipe fica sabendo. */
async function cancelarNoGateway(sub) {
  if (await cancelarNoMP(sub)) return true;
  await avisos.alertarEquipe(`cancelar:${sub.id}`, 'cancele uma assinatura no Mercado Pago',
    `A assinatura "${semMarca(sub.descricao)}" foi cancelada no site, mas o Mercado Pago não confirmou (código ${sub.gateway_preapproval_id}). Tentamos de novo todo dia. Para garantir que o cliente não seja cobrado, cancele também pelo painel do Mercado Pago.`);
  return false;
}

// ─── E-mails (um por fato, depois do commit) ────────────────

const maisTarde = (a, b) => (a && b ? new Date(Math.max(a, b)) : a || null);

/** Até quando vai o acesso do primeiro item do pedido: o que foi pago, ou mais (dias de folga, ou dados pela equipe). */
async function fimDoAcesso(userId, itens) {
  const [pago, agora] = await Promise.all([acesso.calcular(userId), acesso.valendo(userId)]);
  const [i] = itens;
  if (i?.tipo === 'plano') return maisTarde(pago.plano?.fim, agora.plano.slug === pago.plano?.slug && agora.plano.fim);
  return maisTarde(pago.produtos.get(i?.product_id)?.fim, agora.produtos.get(i?.product_id));
}

const avisarCompra = (pedido, itens, sub, trocadas) => avisos.paraCliente(`compra:${pedido.id}`, pedido.user_id, async (u) =>
  avisos.email.enviarCompraAprovada(u, {
    itens: itens.map((i) => i.descricao), total: pedido.total_centavos, trocadas, desistirAte: limiteDesistencia(pedido.pago_em),
    renova: sub && sub.status !== 'cancelada' ? { valor: sub.valor_centavos, data: acesso.somarCiclo(pedido.pago_em, sub.ciclo) } : null,
    ate: await fimDoAcesso(pedido.user_id, itens),
  }));

const MOTIVOS = {
  cc_rejected_insufficient_amount: 'O banco disse que falta saldo ou limite no cartão.',
  cc_rejected_call_for_authorize: 'O banco quer que você autorize a compra: ligue para ele ou veja o aplicativo.',
  cc_rejected_card_disabled: 'O cartão está bloqueado ou ainda não foi ativado.',
  cc_rejected_bad_filled_date: 'A validade do cartão não confere: ele pode ter vencido.',
  cc_rejected_high_risk: 'O Mercado Pago recusou por segurança.',
};

/** Cartão recusado. As novas tentativas da mesma cobrança não viram outro e-mail. */
async function avisarRecusa(pedidoInicial, pagamento, { primeira, sub = null }) {
  const itens = await itensDoPedido(db, pedidoInicial.id);
  const { rows: [{ n }] } = await db.query(
    'SELECT count(*)::int AS n FROM orders WHERE subscription_id = $1 AND pago_em IS NOT NULL', [sub?.id || null]);
  const i = itens[0];
  const link = primeira ? `/checkout/${pedidoInicial.id}`
    : `/checkout?${i.tipo === 'plano' ? `plano=${i.slug}&ciclo=${i.ciclo}` : `produto=${i.slug}`}`;
  return avisos.paraCliente(`recusa:${sub?.gateway_preapproval_id || pagamento.id}:${n}`, pedidoInicial.user_id, (u) =>
    avisos.email.enviarCobrancaRecusada(u, {
      descricao: itens.map((x) => x.descricao).join(', '), valor: pagamento.valorCentavos, primeira,
      motivo: MOTIVOS[pagamento.statusDetalhe] || 'O banco não disse o motivo.', link: `${env.FRONTEND_URL}${link}` }));
}

/** Só para quem chegou a ser cliente: tentativa que nunca foi paga não vira e-mail. */
async function avisarCancelamento(sub) {
  const { rows: [inicial] } = await db.query('SELECT pago_em FROM orders WHERE id = $1', [sub.pedido_inicial_id]);
  if (!inicial.pago_em) return;
  const ate = await fimDoAcesso(sub.user_id, await itensDoPedido(db, sub.pedido_inicial_id));
  await avisos.paraCliente(`cancelada:${sub.id}`, sub.user_id, (u) => avisos.email.enviarAssinaturaCancelada(u, {
    descricao: semMarca(sub.descricao), ate: ate > new Date() ? ate : null }));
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
async function sincronizarAssinatura(preapprovalId, lida = null) {
  const a = lida || await mp.buscarAssinatura(preapprovalId);
  const [antes, sub] = await db.transaction(async (tx) => {
    // Pela referência só enquanto não sabemos o código: depois de trocar de cartão, a antiga (cancelada) não manda na nova
    const { rows: [s] } = await tx.query(
      `SELECT * FROM subscriptions WHERE gateway_preapproval_id = $2::text
         OR (gateway_preapproval_id IS NULL AND id::text = $1::text) FOR UPDATE`, [a.assinaturaId, a.id]);
    if (!s) return [];
    // O que cancelamos não volta a ficar ativo porque o Mercado Pago ainda não ficou sabendo. E o cartão antigo, que sai
    // enquanto o novo entra (assinar), não encerra a assinatura
    const trocandoCartao = s.criando_em && s.gateway_cancelada_em;
    const status = s.status === 'cancelada' || trocandoCartao ? s.status : a.status;
    const { rows } = await tx.query(
      `UPDATE subscriptions SET gateway_preapproval_id = $2, status = $3::text, proxima_cobranca = COALESCE($4::timestamptz, proxima_cobranca),
         cancelada_em = CASE WHEN $3::text = 'cancelada' THEN COALESCE(cancelada_em, now()) ELSE cancelada_em END,
         gateway_cancelada_em = CASE WHEN $5 THEN COALESCE(gateway_cancelada_em, now()) ELSE gateway_cancelada_em END,
         criando_em = CASE WHEN gateway_preapproval_id IS NULL THEN NULL ELSE criando_em END, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [s.id, a.id, status, a.proximaCobranca, a.status === 'cancelada']);
    return [s, rows[0]];
  });
  if (!sub) return assinaturaDesconhecida(a);
  if (sub.status === 'cancelada' && antes.status !== 'cancelada') await avisarCancelamento(sub);
  return sub;
}

/**
 * O Mercado Pago tem uma assinatura nossa com um código que não é o guardado: ela nasceu numa tentativa que ficou sem
 * resposta. Se é por ela que estávamos esperando, passa a valer. Se já existe outra, sai: as duas cobrariam o cliente.
 */
async function assinaturaDesconhecida(a) {
  const { rows: [sub] } = await db.query(
    `SELECT *, COALESCE(criando_em > now() - interval '2 minutes', false) AS criando_agora FROM subscriptions WHERE id::text = $1`, [a.assinaturaId]);
  if (!sub || sub.criando_agora || !['ativa', 'pausada'].includes(a.status)) return null;   // criando agora: assinar cuida dela
  if (sub.criando_em && sub.status !== 'cancelada') return guardarAssinatura(sub.id, sub.pedido_inicial_id, a);
  await mp.cancelarAssinatura(a.id);   // se falhar, o erro faz o Mercado Pago mandar o aviso de novo
  await soltarCriacao(sub.id);
  await avisos.alertarEquipe(`sobrando:${a.id}`, 'assinatura em dobro cancelada',
    `O Mercado Pago tinha uma segunda assinatura de "${semMarca(sub.descricao)}" (código ${a.id}), criada numa tentativa que ficou sem resposta. Já cancelamos. Veja no painel do Mercado Pago se ela chegou a cobrar o cliente e, se cobrou, devolva.`);
  return null;
}

/** O código que o Mercado Pago deu passa a ser o desta assinatura, e o pedido volta a esperar a 1ª cobrança. */
async function guardarAssinatura(subId, pedidoId, a) {
  await db.query(
    `UPDATE subscriptions SET gateway_preapproval_id = $2, status = $3, proxima_cobranca = $4, cancelada_em = NULL,
       gateway_cancelada_em = NULL, conferida_em = NULL, criando_em = NULL, updated_at = now() WHERE id = $1`,
    [subId, a.id, a.status, a.proximaCobranca]);
  await db.query(`UPDATE orders SET status = 'pendente', gateway_status = $2 WHERE id = $1 AND pago_em IS NULL`,
    [pedidoId, `assinatura_${a.statusBruto}`]);
  return lerAssinatura(subId);
}

const soltarCriacao = (subId) => db.query('UPDATE subscriptions SET criando_em = NULL WHERE id = $1', [subId]);

/** Criação que ficou sem resposta há mais de 2 minutos: pergunta ao Mercado Pago se a assinatura existe. Lança erro se ele não responder. */
async function resolverCriacao(sub) {
  const a = await mp.procurarAssinatura(sub.id);
  if (a && a.id !== sub.gateway_preapproval_id) await assinaturaDesconhecida(a);
  else await soltarCriacao(sub.id);
}

const lerAssinatura = async (id) => (await db.query(
  `SELECT s.*, o.status AS status_inicial, o.pago_em AS pago_inicial, o.total_centavos AS total_inicial
     FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id WHERE s.id = $1`, [id])).rows[0] || null;

/**
 * Uma cobrança da assinatura. Idempotente: o mesmo pagamento nunca vira dois pedidos.
 * 1ª cobrança aprovada → paga o pedido inicial (e as próximas passam a ser no valor cheio, sem o desconto).
 * Cobranças seguintes → pedido de renovação pago, que estende o acesso por mais um ciclo.
 * Cobrança recusada → nada é liberado e o cliente é avisado; o Mercado Pago tenta de novo sozinho.
 */
async function aplicarCobrancaAssinatura(pagamento, assinaturaId, { conferindo = false } = {}) {
  if (!UUID.test(String(assinaturaId))) return null;
  const { rows: [conhecido] } = await db.query('SELECT id, pago_em FROM orders WHERE gateway_payment_id = $1', [pagamento.id]);
  if (conhecido?.pago_em) return aplicarPagamento({ ...pagamento, pedidoId: conhecido.id });   // ex.: estorno de uma cobrança

  const sub = await lerAssinatura(assinaturaId);
  if (!sub) return null;
  const status = mp.statusDoPedido(pagamento.status);

  if (status !== 'pago') {
    if (status !== 'recusado' || sub.status === 'cancelada') return null;
    const inicial = { id: sub.pedido_inicial_id, user_id: sub.user_id };
    const primeira = !sub.pago_inicial;
    // 1ª cobrança: o pedido vira "recusado" e o cliente pode usar outro cartão. Renovação: só o aviso; o acesso ganha a folga.
    const r = primeira ? await aplicarPagamento({ ...pagamento, pedidoId: sub.pedido_inicial_id }) : null;
    if (!primeira) await db.transaction((tx) => acesso.atualizar(tx, inicial, { soFolga: true }));
    // Recusa velha, de um cartão que a pessoa já trocou: não mudou o pedido, então não vira e-mail
    else if (r?.status !== 'recusado' || r.gateway_payment_id !== pagamento.id) return r;
    await avisarRecusa(inicial, pagamento, { primeira, sub });
    return r;
  }

  // Chegou a cobrança cheia e a 1ª (com desconto) nunca chegou: aquele aviso se perdeu. Lê tudo de novo, da mais antiga.
  if (!sub.pago_inicial && !conferindo && pagamento.valorCentavos !== sub.total_inicial && sub.gateway_preapproval_id) {
    await conferirAssinatura(sub);
    return aplicarCobrancaAssinatura(pagamento, assinaturaId, { conferindo: true });
  }

  const primeira = !sub.pago_inicial;
  const pedidoId = primeira ? sub.pedido_inicial_id : await criarPedidoRenovacao(sub, pagamento);
  const resultado = await aplicarPagamento({ ...pagamento, pedidoId });
  if (resultado?.status !== 'pago') return resultado;

  await db.query(
    `UPDATE subscriptions SET status = CASE WHEN status = 'pendente' THEN 'ativa' ELSE status END,
       proxima_cobranca = now() + $2::interval, updated_at = now() WHERE id = $1`,
    [sub.id, PRAZO[sub.ciclo]]);

  if (sub.status === 'cancelada') {
    await cancelarNoGateway(sub);
    await avisos.alertarEquipe(`cobrada-cancelada:${pagamento.id}`, 'assinatura cancelada foi cobrada',
      `O Mercado Pago cobrou ${reais(pagamento.valorCentavos)} (pagamento nº ${pagamento.id}) de uma assinatura já cancelada: "${semMarca(sub.descricao)}". O tempo pago foi somado ao acesso do cliente. Se ele não queria essa cobrança, devolva pelo painel do Mercado Pago.`);
  } else if (pagamento.valorCentavos === sub.total_inicial) {
    await tirarDesconto(sub);
  }
  return resultado;
}

/** Depois da 1ª cobrança, as próximas são no valor cheio. Se falhar, a conferência diária compara os valores e tenta de novo. */
async function tirarDesconto(sub) {
  if (sub.total_inicial >= sub.valor_centavos || !sub.gateway_preapproval_id || !mp.configurado()) return;
  try { await mp.atualizarValorAssinatura(sub.gateway_preapproval_id, sub.valor_centavos); }
  catch (err) { console.error(`❌ Não foi possível tirar o desconto da assinatura ${sub.id} (tentamos de novo amanhã):`, err.message); }
}

/**
 * Pedido de renovação (cópia dos itens do pedido inicial), já ligado ao pagamento. Guarda o valor que foi pago de verdade:
 * só nós mudamos o valor da assinatura, então uma renovação mais barata (o desconto não saiu a tempo) também vale.
 */
async function criarPedidoRenovacao(sub, pagamento) {
  const total = pagamento.valorCentavos;
  const cheio = Math.max(total, sub.valor_centavos);
  return db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `INSERT INTO orders (user_id, total_centavos, subtotal_centavos, desconto_centavos, subscription_id, gateway_payment_id, gateway_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'renovacao')
       ON CONFLICT (gateway_payment_id) WHERE gateway_payment_id IS NOT NULL DO NOTHING RETURNING id`,
      [sub.user_id, total, cheio, cheio - total, sub.id, pagamento.id]);
    if (!rows[0]) return (await tx.query('SELECT id FROM orders WHERE gateway_payment_id = $1', [pagamento.id])).rows[0].id;
    await tx.query(
      `INSERT INTO order_items (order_id, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos)
       SELECT $1, tipo, plan_id, product_id, ciclo, descricao, quantidade, preco_unit_centavos FROM order_items WHERE order_id = $2`,
      [rows[0].id, sub.pedido_inicial_id]);
    return rows[0].id;
  });
}

/**
 * Lê a assinatura e todas as cobranças dela no Mercado Pago e aplica o que faltar, da mais antiga para a mais nova
 * (a 1ª tem o desconto; fora de ordem, os valores não bateriam). Pode rodar quantas vezes quiser. Lança erro se o MP não responder.
 */
async function conferirAssinatura(sub) {
  await db.query('UPDATE subscriptions SET conferida_em = now() WHERE id = $1', [sub.id]);
  const la = await mp.buscarAssinatura(sub.gateway_preapproval_id);
  const cobrancas = (await mp.listarCobrancasAssinatura(sub.gateway_preapproval_id)).filter((c) => c.paymentId);
  const { rows: feitos } = await db.query(
    `SELECT gateway_payment_id AS id FROM orders WHERE subscription_id = $1 AND status = 'pago'`, [sub.id]);
  const pagas = new Set(feitos.map((r) => r.id));

  for (const [i, c] of cobrancas.entries()) {
    if (c.statusPagamento === 'approved' && pagas.has(c.paymentId)) continue;
    // Recusa antiga não interessa: só a última diz como a assinatura está agora
    if (c.statusPagamento === 'rejected' && i < cobrancas.length - 1) continue;
    await aplicarCobrancaAssinatura(await mp.buscarPagamento(c.paymentId), sub.id, { conferindo: true });
  }

  await sincronizarAssinatura(sub.gateway_preapproval_id, la);
  const atual = await lerAssinatura(sub.id);
  if (atual.status === 'cancelada' && !atual.gateway_cancelada_em) await cancelarNoGateway(atual);
  if (atual.status === 'ativa' && atual.pago_inicial) {
    if (la.valor === atual.total_inicial) await tirarDesconto(atual);
    // Cobrança do ciclo ainda não chegou: o acesso ganha alguns dias de folga
    await db.transaction((tx) => acesso.atualizar(tx, { id: atual.pedido_inicial_id, user_id: atual.user_id }, { soFolga: true }));
  }
  return lerAssinatura(sub.id);
}

/** Compra avulsa parada (Pix pago e aviso perdido, por exemplo): lê os pagamentos dela no Mercado Pago. */
async function conferirPedido(pedidoId) {
  for (const p of await mp.buscarPagamentosDoPedido(pedidoId)) await aplicarPagamento({ ...p, pedidoId });
}

/**
 * A tela está esperando este pedido: se ele não foi pago, pergunta ao Mercado Pago em vez de depender do aviso.
 * Erro aqui só vai para o log: a tela pergunta de novo em alguns segundos.
 */
async function conferirNaTela(pedido, paymentId) {
  if (!mp.configurado() || !['pendente', 'recusado', 'em_analise'].includes(pedido.status)) return;
  try {
    if (pedido.subscription_id) {
      let sub = await lerAssinatura(pedido.subscription_id);
      if (sub.criando_em && Date.now() - sub.criando_em > 120_000) {
        await resolverCriacao(sub);
        sub = await lerAssinatura(sub.id);
      }
      // No máximo uma vez a cada 15 s (a tela pergunta a cada 5)
      const recente = sub.conferida_em && Date.now() - new Date(sub.conferida_em) < 15_000;
      if (sub.gateway_preapproval_id && !recente) await conferirAssinatura(sub);
      return;
    }
    const id = paymentId || pedido.gateway_payment_id;
    if (!/^\d{1,20}$/.test(id || '')) return;
    const pagamento = await mp.buscarPagamento(id);
    if (pagamento.pedidoId === pedido.id) await aplicarPagamento(pagamento);
  } catch (err) {
    console.warn(`⚠️  Não foi possível conferir o pedido ${pedido.id} no Mercado Pago:`, err.message);
  }
}

async function listarDoUsuario(userId) {
  const { rows: pedidos } = await db.query(`${PEDIDO} WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 50`, [userId]);
  if (!pedidos.length) return [];
  const itens = await itensDoPedido(db, pedidos.map((p) => p.id));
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
  if (pedido.desconto_centavos > 0) await encerrarOutroComDesconto(usuario.id, pedido.id);
  if (pedido.subscription_id) return assinar(usuario, pedido, dados);

  let pagamento;
  try {
    pagamento = await mp.criarPagamento(pedido, dados);
  } catch (err) {
    console.error('❌ Mercado Pago recusou o pagamento:', err.message || err);
    throw new AppError('O Mercado Pago não aceitou os dados do pagamento. Confira e tente novamente.', 502);
  }
  // Se o pedido foi pago nesse meio-tempo (o Pix que estava aberto), este é um segundo pagamento: não toma o lugar do primeiro
  await db.query('UPDATE orders SET gateway_payment_id = $2, gateway_status = $3 WHERE id = $1 AND pago_em IS NULL',
    [pedido.id, pagamento.id, statusBruto(pagamento)]);
  await aplicarPagamento(pagamento);
  return {
    pedido: await buscarDoUsuario(usuario.id, pedido.id),
    pagamento: {
      id: pagamento.id, status: pagamento.status, statusDetalhe: pagamento.statusDetalhe, metodo: pagamento.metodo,
      pix: pagamento.pix, boletoUrl: pagamento.boletoUrl,
    },
  };
}

/**
 * O desconto é de uma compra só, mas só fica gasto quando o dinheiro entra. Um Pix com desconto aberto em outro pedido sai
 * antes de este ser cobrado: senão os dois sairiam com desconto.
 */
async function encerrarOutroComDesconto(userId, pedidoId) {
  const { rows } = await db.query(
    `SELECT o.id, o.gateway_payment_id, o.subscription_id FROM orders o LEFT JOIN subscriptions s ON s.id = o.subscription_id
      WHERE o.user_id = $1 AND o.id <> $2 AND o.desconto_centavos > 0 AND o.pago_em IS NULL AND (
        (s.id IS NULL AND o.gateway_payment_id IS NOT NULL AND o.status IN ('pendente', 'em_analise'))
        OR s.criando_em IS NOT NULL OR (s.status = 'ativa' AND o.status = 'pendente'))`, [userId, pedidoId]);
  for (const o of rows) {
    const saiu = !o.subscription_id && await mp.cancelarPagamento(o.gateway_payment_id).then(() => true, () => false);
    if (!saiu) {
      throw new AppError(`O pagamento do pedido #${o.id.slice(0, 8)}, que também tem o desconto de primeira compra, ainda está em andamento. Espere ele terminar para pagar este.`, 409);
    }
    await db.query(`UPDATE orders SET status = 'cancelado' WHERE id = $1 AND pago_em IS NULL`, [o.id]);
  }
}

/**
 * Uma criação de cada vez: dois cliques (ou duas abas) virariam duas assinaturas cobrando.
 * @returns {Promise<boolean>} true se a tentativa anterior ficou sem resposta (ela pode ter nascido no Mercado Pago)
 */
async function reservarCriacao(subId) {
  return db.transaction(async (tx) => {
    const { rows: [s] } = await tx.query(
      `SELECT criando_em, criando_em > now() - interval '2 minutes' AS agora FROM subscriptions WHERE id = $1 FOR UPDATE`, [subId]);
    if (s.agora) throw new AppError('Seu pagamento já está sendo processado. Espere 2 minutos e atualize esta página.', 409);
    await tx.query('UPDATE subscriptions SET criando_em = now() WHERE id = $1', [subId]);
    return Boolean(s.criando_em);
  });
}

/** Pedido de assinatura: o cartão do formulário vira uma assinatura no Mercado Pago, que cobra sozinho a cada ciclo. */
async function assinar(usuario, pedido, dados) {
  if (!dados.token || ['pix', 'bolbradesco', 'pec'].includes(dados.payment_method_id)) {
    throw new AppError('A renovação automática é só no cartão de crédito. Para pagar com Pix, volte e escolha "Pagar só este período".', 422);
  }
  const semResposta = await reservarCriacao(pedido.subscription_id);
  // A marca fica quando o Mercado Pago não respondeu: ninguém cria outra assinatura antes de procurar por esta
  let ficaMarcada = false;
  try {
    return await assinarReservado(usuario, pedido, dados, semResposta, () => { ficaMarcada = true; });
  } finally {
    if (!ficaMarcada) await soltarCriacao(pedido.subscription_id);
  }
}

async function assinarReservado(usuario, pedido, dados, semResposta, manterMarca) {
  let sub = await lerAssinatura(pedido.subscription_id);
  if (semResposta) {
    let a;
    try { a = await mp.procurarAssinatura(sub.id); }
    catch (err) {
      console.error('❌ Assinatura sem resposta: não deu para procurar no Mercado Pago:', err.message);
      manterMarca();
      // Volta a marca para trás: a dúvida continua, mas a pessoa pode tentar de novo já
      await db.query(`UPDATE subscriptions SET criando_em = now() - interval '3 minutes' WHERE id = $1`, [sub.id]);
      throw new AppError('Não conseguimos falar com o Mercado Pago agora. Tente de novo em instantes.', 502);
    }
    if (a && a.id !== sub.gateway_preapproval_id) {
      sub = await guardarAssinatura(sub.id, pedido.id, a);
      await db.query('UPDATE subscriptions SET criando_em = now() WHERE id = $1', [sub.id]);   // ainda pode nascer outra abaixo
    }
  }
  if (sub.gateway_preapproval_id && sub.status !== 'cancelada') {
    // Já existe um cartão nesta assinatura. Confere no Mercado Pago antes de trocar: a cobrança pode ter passado agora há pouco
    try { sub = await conferirAssinatura(sub); }
    catch (err) {
      console.error('❌ Troca de cartão: não deu para conferir a assinatura:', err.message);
      throw new AppError('Não conseguimos falar com o Mercado Pago agora. Tente de novo em instantes.', 502);
    }
    if (sub.pago_inicial) {
      return { pedido: await buscarDoUsuario(usuario.id, pedido.id),
        pagamento: { id: sub.gateway_preapproval_id, status: 'approved', statusDetalhe: 'accredited', metodo: dados.payment_method_id, pix: null, boletoUrl: null } };
    }
    if (sub.status === 'ativa' && sub.status_inicial === 'pendente') {
      throw new AppError('O Mercado Pago ainda está fazendo a primeira cobrança no cartão que você informou. Pode levar até 1 hora, e avisamos por e-mail. Se ela for recusada, você troca o cartão aqui.', 409);
    }
    // A antiga sai ANTES de a nova nascer: nunca há dois cartões cobrando a mesma assinatura
    if (sub.status !== 'cancelada' && !(await cancelarNoMP(sub))) {
      throw new AppError('Não foi possível trocar o cartão agora. Tente de novo em instantes.', 502);
    }
  }

  let a;
  try {
    a = await mp.criarAssinatura({ assinatura: sub, pedido, email: dados.payer?.email || usuario.email, cardTokenId: dados.token });
  } catch (err) {
    console.error('❌ Mercado Pago não criou a assinatura:', err.message || err);
    // Sem resposta (demorou, caiu) não quer dizer que não criou. Só um "não" dele (4xx) deixa tentar outro cartão já
    a = await mp.procurarAssinatura(sub.id).catch(() => null);
    if (!a && err.status >= 400 && err.status < 500) {
      throw new AppError('O Mercado Pago não aceitou o cartão para a assinatura. Confira os dados ou use outro cartão.', 502);
    }
    if (!a) {
      manterMarca();
      throw new AppError('O Mercado Pago demorou para responder. Espere 2 minutos e atualize esta página: se o pagamento passou, ele aparece aqui.', 502);
    }
  }
  await guardarAssinatura(sub.id, pedido.id, a);
  return {
    pedido: await buscarDoUsuario(usuario.id, pedido.id),
    // A primeira cobrança é feita pelo Mercado Pago logo em seguida; o produto é liberado quando ela for aprovada.
    pagamento: { id: a.id, status: a.status === 'ativa' ? 'in_process' : 'pending', statusDetalhe: 'assinatura_autorizada',
      metodo: dados.payment_method_id, pix: null, boletoUrl: null },
    assinatura: { id: sub.id, status: a.status },
  };
}

/** Assinaturas da conta (para acompanhar e cancelar em Pedidos e pagamentos, e para Planos saber o que já renova sozinho). */
async function listarAssinaturas(userId) {
  const { rows } = await db.query(
    `SELECT s.*, o.status AS status_inicial, o.pago_em AS pago_inicial, i.tipo, i.product_id, pl.slug AS plano, pr.slug AS produto
       FROM subscriptions s JOIN orders o ON o.id = s.pedido_inicial_id
       JOIN LATERAL (SELECT * FROM order_items WHERE order_id = o.id ORDER BY tipo, id LIMIT 1) i ON true
       LEFT JOIN plans pl ON pl.id = i.plan_id LEFT JOIN products pr ON pr.id = i.product_id
     WHERE s.user_id = $1 AND (o.pago_em IS NOT NULL OR s.status IN ('ativa', 'pausada')) ORDER BY s.created_at DESC`, [userId]);
  if (!rows.length) return [];
  const [{ plano, produtos }, agora] = await Promise.all([acesso.calcular(userId), acesso.valendo(userId)]);
  return rows.map((s) => {
    const fim = (s.plano ? plano?.slug === s.plano && plano.fim : produtos.get(s.product_id)?.fim) || null;
    const real = s.plano ? agora.plano.slug === s.plano && agora.plano.fim : agora.produtos.get(s.product_id);
    const viva = s.status === 'ativa' && Boolean(s.pago_inicial);
    return {
      id: s.id, ciclo: s.ciclo, descricao: semMarca(s.descricao), valor: s.valor_centavos,
      // Autorizada no Mercado Pago não é paga: até a 1ª cobrança passar, a tela não pode dizer "ativa"
      status: s.status === 'ativa' && !s.pago_inicial ? 'pendente' : s.status,
      recusada: s.status !== 'cancelada' && s.status_inicial === 'recusado',
      // O período pago acabou e a cobrança nova não entrou
      atrasada: viva && Boolean(fim) && fim <= new Date(),
      pedidoId: s.pedido_inicial_id, plano: s.plano, produto: s.produto, acessoAte: maisTarde(fim, real),
      proximaCobranca: viva ? s.proxima_cobranca : null, canceladaEm: s.cancelada_em, criadaEm: s.created_at,
    };
  });
}

/** Cancela as próximas cobranças. O acesso continua até o fim do período que já foi pago. */
async function cancelarAssinatura(usuario, assinaturaId) {
  const { rows } = await db.query('SELECT * FROM subscriptions WHERE id = $1 AND user_id = $2', [assinaturaId, usuario.id]);
  const sub = rows[0];
  if (!sub) throw new AppError('Assinatura não encontrada.', 404);
  if (sub.status !== 'cancelada') {
    if (!(await cancelarNoMP(sub))) {
      throw new AppError('Não foi possível cancelar agora. Tente de novo em instantes ou fale com o suporte.', 502);
    }
    await db.query(`UPDATE subscriptions SET status = 'cancelada', cancelada_em = now(), updated_at = now() WHERE id = $1`, [sub.id]);
    // Se a 1ª cobrança nunca passou, o pedido também acaba (senão "Pagar" continuaria aparecendo)
    await db.query(`UPDATE orders SET status = 'cancelado' WHERE id = $1 AND pago_em IS NULL AND status IN ('pendente', 'recusado')`,
      [sub.pedido_inicial_id]);
    await avisarCancelamento(sub);
  }
  return (await listarAssinaturas(usuario.id)).find((a) => a.id === sub.id) || null;
}

/**
 * Desistência nos 7 primeiros dias (CDC, art. 49): para as cobranças na hora e abre um chamado para a equipe devolver
 * o dinheiro no painel do Mercado Pago. O acesso só sai quando o reembolso acontecer.
 */
async function desistir(usuario, pedidoId, motivo) {
  const { rows: [pedido] } = await db.query(`${PEDIDO} WHERE o.id = $1 AND o.user_id = $2`, [pedidoId, usuario.id]);
  if (!pedido) throw new AppError('Pedido não encontrado.', 404);
  if (pedido.desistencia) throw new AppError('Já recebemos seu pedido de reembolso. A resposta chega no seu e-mail.', 409);
  if (!podeDesistir(pedido)) {
    throw new AppError('O prazo de 7 dias para desistir desta compra já passou. Você ainda pode cancelar a assinatura ou falar com o suporte.', 409);
  }
  if (pedido.subscription_id) await cancelarAssinatura(usuario, pedido.subscription_id);

  const descricao = (await itensDoPedido(db, pedido.id)).map((i) => i.descricao).join(', ');
  const numero = pedido.id.slice(0, 8);
  await require('./suporte.service').abrirChamado({
    conversaId: `desistencia-${pedido.id}`, usuario, email: usuario.email, urgente: true,
    resumo: `REEMBOLSO (desistência em até 7 dias). Pedido #${numero}: ${descricao}, ${reais(pedido.total_centavos)}, pago em ${dataBR(pedido.pago_em)}. `
      + `Pagamento nº ${pedido.gateway_payment_id} no Mercado Pago: abra o pagamento no painel e devolva o valor total. A assinatura já foi cancelada.`
      + (motivo ? `\nMotivo: ${motivo}` : ''),
  });
  await avisos.paraCliente(`desistencia:${pedido.id}`, usuario.id, (u) =>
    avisos.email.enviarDesistenciaRecebida(u, { pedido: numero, descricao, valor: pedido.total_centavos }));
  return buscarDoUsuario(usuario.id, pedido.id);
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

/** @param {{ paymentId?: string }} [conferir]  se vier, confere antes no Mercado Pago (a tela está esperando) */
async function buscarDoUsuario(userId, pedidoId, conferir = null) {
  const ler = () => db.query(`${PEDIDO} WHERE o.id = $1 AND o.user_id = $2`, [pedidoId, userId]);
  let { rows } = await ler();
  if (!rows[0]) throw new AppError('Pedido não encontrado.', 404);
  if (conferir) {
    await conferirNaTela(rows[0], conferir.paymentId);
    rows = (await ler()).rows;
  }
  return pedidoToPublic(rows[0], await itensDoPedido(db, [pedidoId]));
}

module.exports = {
  criarCheckout, previa, pagar, simularPagamento, aplicarPagamento, listarDoUsuario, buscarDoUsuario, montarItens, pedidoToPublic,
  simulado, percentualDesconto, processarPagamento, processarCobrancaAutorizada, sincronizarAssinatura, aplicarCobrancaAssinatura,
  conferirAssinatura, conferirPedido, resolverCriacao, cancelarNoMP, listarAssinaturas, cancelarAssinatura, desistir, limiteDesistencia,
};
