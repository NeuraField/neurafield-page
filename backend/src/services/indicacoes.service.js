/**
 * Indicação e comissão: quem é de fora da NF cria um link (?de=codigo) e recebe uma parte da primeira compra de cada
 * cliente que criou a conta por ele.
 *
 * - Parceiro (cargo dado pelo dono) recebe o percentual do nível dele, que sobe sozinho com os clientes que ele traz;
 *   qualquer outra conta de fora da equipe é colaborador ("Indique e ganhe" no site) e começa no mínimo. O dono pode dar
 *   mais do que isso a alguém, no painel. Níveis e faixas ficam em config/cargos.js.
 * - A porcentagem fica gravada em cada venda: mudar depois só vale para as próximas.
 * - Só libera depois do prazo de desistência do cliente; dinheiro devolvido cancela a comissão.
 * - O site não paga ninguém: a equipe paga por fora e marca no painel. Comissão paga entra nas despesas do mês.
 */
const crypto = require('crypto');
const db = require('../db');
const cargos = require('../config/cargos');
const users = require('../repositories/users.repo');
const beneficios = require('./beneficios.service');
const AppError = require('../utils/AppError');

/** 'parceiro', 'colaborador' ou null (conta da NF, que não recebe comissão). */
const papelDe = (u) => (users.contaDaNF(u) ? null : u.cargo === 'parceiro' ? 'parceiro' : 'colaborador');

/** Faixa da pessoa (`u.clientes` = CLIENTES). O parceiro nunca recebe menos do que o nível dele dá. */
function faixaDe(u) {
  const papel = papelDe(u);
  const faixa = cargos.CARGOS[papel]?.comissao || null;
  return papel === 'parceiro' ? { ...faixa, min: cargos.NIVEIS_PARCEIRO[cargos.nivelPorClientes(u.clientes) - 1].percentual } : faixa;
}

/** Porcentagem que vale agora. Quem deixou de ser parceiro volta para dentro da faixa do colaborador. */
function percentualDe(u) {
  const faixa = faixaDe(u);
  return faixa ? Math.min(Math.max(u.comissao_pct ?? faixa.min, faixa.min), faixa.max) : null;
}

/**
 * Vendas com a situação de cada uma, tirada do pedido. Passado o prazo, continua "aguardando" enquanto houver desistência
 * pedida ou disputa no Mercado Pago. "devolvida" = já paga a quem indicou, mas o cliente recebeu o dinheiro de volta.
 */
const VENDAS = `SELECT c.*, o.user_id AS cliente_id,
    (SELECT string_agg(i.descricao, ', ') FROM order_items i WHERE i.order_id = o.id) AS itens,
    CASE WHEN o.status <> 'pago' THEN CASE WHEN c.paga_em IS NULL THEN 'cancelada' ELSE 'devolvida' END
         WHEN c.paga_em IS NOT NULL THEN 'paga'
         WHEN c.libera_em > now() OR o.gateway_status = 'in_mediation' OR EXISTS (SELECT 1 FROM support_tickets t
           WHERE t.conversa_id = 'desistencia-' || o.id AND t.status <> 'fechado') THEN 'aguardando'
         ELSE 'a_pagar' END AS situacao
  FROM comissoes c JOIN orders o ON o.id = c.order_id`;

/** Totais por pessoa. "paga" soma tudo o que já saiu do caixa, inclusive venda que o cliente desfez depois. */
const TOTAIS = `SELECT user_id, (count(*) FILTER (WHERE situacao NOT IN ('cancelada', 'devolvida')))::int AS vendas,
    COALESCE(sum(valor_centavos) FILTER (WHERE situacao = 'aguardando'), 0)::int AS aguardando,
    COALESCE(sum(valor_centavos) FILTER (WHERE situacao = 'a_pagar'), 0)::int AS a_pagar,
    COALESCE(sum(valor_centavos) FILTER (WHERE paga_em IS NOT NULL), 0)::int AS paga,
    COALESCE(json_agg(id) FILTER (WHERE situacao = 'a_pagar'), '[]') AS ids FROM (${VENDAS}) v`;

/** Quantos clientes a conta `u` trouxe que já passaram do prazo e não receberam o dinheiro de volta. */
const CLIENTES = `(SELECT count(DISTINCT v.cliente_id)::int FROM (${VENDAS}) v WHERE v.user_id = u.id AND v.situacao IN ('a_pagar', 'paga'))`;

/** Grava o nível de cada parceiro (ou só o de um) e avisa a neura-api de quem mudou. Devolve quantos mudaram. */
exports.atualizarNiveis = async (id = null) => {
  const { rows } = await db.query(`SELECT u.id, u.parceiro_nivel, ${CLIENTES} AS clientes FROM users u
    WHERE u.ativo AND u.cargo = 'parceiro' AND ($1::uuid IS NULL OR u.id = $1)`, [id]);
  const mudaram = rows.filter((u) => cargos.nivelPorClientes(u.clientes) !== u.parceiro_nivel);
  for (const u of mudaram) {
    await db.query('UPDATE users SET parceiro_nivel = $2 WHERE id = $1', [u.id, cargos.nivelPorClientes(u.clientes)]);
    require('./sincronia.service').agendar(u.id);
  }
  return mudaram.length;
};

const vendaPublica = (v) => ({
  id: v.id, em: v.created_at, itens: v.itens, base: v.base_centavos, percentual: v.percentual, valor: v.valor_centavos,
  situacao: v.situacao, liberaEm: v.libera_em, pagaEm: v.paga_em,
});
const totaisPublicos = (t) => ({ aguardando: t?.aguardando || 0, a_pagar: t?.a_pagar || 0, paga: t?.paga || 0 });

// Sem letras e números que se confundem (i, l, 0, 1, o)
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
/** "José da Silva" → "jose-7k2m". O final sorteado impede que alguém adivinhe ou repita o código de outra pessoa. */
function novoCodigo(nome) {
  const primeiro = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).find(Boolean) || 'nf';
  return `${primeiro.slice(0, 20)}-${Array.from({ length: 4 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join('')}`;
}

/** O que a própria pessoa vê: o link, a porcentagem e as vendas, sem dizer quem é o cliente. */
exports.minhas = async (user, { ultimas = 200 } = {}) => {
  const { rows: [u] } = await db.query(`SELECT codigo_indicacao, comissao_pct, ${CLIENTES} AS clientes FROM users u WHERE id = $1`, [user.id]);
  const papel = papelDe(user) || 'equipe';
  const nivel = papel === 'parceiro' ? cargos.nivelPorClientes(u.clientes) : null;
  // A tela já mostra o nível novo: os produtos que ele libera não esperam a próxima rodada das tarefas
  if (nivel && nivel !== user.parceiro_nivel) await exports.atualizarNiveis(user.id);
  const [{ rows: [cadastros] }, { rows: [totais] }, { rows: vendas }] = await Promise.all([
    db.query('SELECT count(*)::int AS n FROM users WHERE origem = $1', [u.codigo_indicacao]),
    db.query(`${TOTAIS} WHERE user_id = $1 GROUP BY user_id`, [user.id]),
    db.query(`${VENDAS} WHERE c.user_id = $1 ORDER BY c.created_at DESC LIMIT $2`, [user.id, ultimas]),
  ]);
  return {
    papel, nivel, clientes: u.clientes, percentual: percentualDe({ ...user, ...u }), codigo: u.codigo_indicacao,
    cadastros: cadastros.n, totais: totaisPublicos(totais), vendas: vendas.map(vendaPublica),
  };
};

/** Para "Baixar meus dados": por qual link a pessoa veio e, se ela indica, o link e todas as vendas dela. */
exports.exportar = async (user) => {
  const { rows: [u] } = await db.query('SELECT origem, indica_desde FROM users WHERE id = $1', [user.id]);
  const minhas = await exports.minhas(user, { ultimas: null });
  return { veioPeloLink: u.origem, ...(minhas.codigo || minhas.vendas.length ? { indicaDesde: u.indica_desde, ...minhas } : {}) };
};

/** Cria o link da pessoa. O código é um só e nunca muda: os clientes ficam ligados a ele (users.origem). */
exports.criarLink = async (user) => {
  if (!papelDe(user)) throw new AppError('Sua conta é da equipe da NF, e a comissão é para quem está de fora.', 409);
  if (!user.email_verificado) {
    throw new AppError('Confirme seu e-mail primeiro: o link está na mensagem que mandamos no cadastro.', 403, 'email');
  }
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    const { rows: [u] } = await db.query(
      `UPDATE users SET indica_desde = COALESCE(indica_desde, now()), codigo_indicacao = COALESCE(codigo_indicacao,
         (SELECT $2::varchar WHERE NOT EXISTS (SELECT 1 FROM users WHERE codigo_indicacao = $2 OR origem = $2)))
       WHERE id = $1 RETURNING codigo_indicacao`, [user.id, novoCodigo(user.nome)]);
    if (u.codigo_indicacao) return exports.minhas(user);
  }
  throw new AppError('Não foi possível criar o link agora. Tente de novo.', 503);
};

/** Quem ganha pela compra deste cliente, ou null se ele não veio por um link que vale. */
async function quemIndicou(tx, clienteId) {
  // Trava a conta do cliente: duas compras pagas no mesmo instante não viram duas "primeiras"
  const { rows: [cliente] } = await tx.query('SELECT email, origem FROM users WHERE id = $1 FOR NO KEY UPDATE', [clienteId]);
  if (!cliente?.origem) return null;
  const { rows: [quem] } = await tx.query(
    `SELECT id, email, email_verificado, cargo, comissao_pct, ${CLIENTES} AS clientes FROM users u WHERE codigo_indicacao = $1 AND ativo`, [cliente.origem]);
  const percentual = quem && percentualDe(quem);
  // Indicar a si mesmo com outra conta do mesmo e-mail (ana+2@...) não vale
  if (!percentual || beneficios.normalizar(quem.email) === beneficios.normalizar(cliente.email)) return null;
  return { id: quem.id, percentual, emailDoCliente: cliente.email };
}

const gravar = (tx, { id, percentual }, pedido, liberaEm) => tx.query(
  `INSERT INTO comissoes (user_id, order_id, percentual, base_centavos, valor_centavos, libera_em)
   VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (order_id) DO NOTHING`,
  [id, pedido.id, percentual, pedido.total_centavos, Math.floor((pedido.total_centavos * percentual) / 100), liberaEm]);

/**
 * Pedido pago (que não é renovação): registra a comissão se for a primeira compra de um cliente indicado. Roda dentro
 * da transação do pagamento, antes de `beneficios.registrar` (é ele que marca que a pessoa já comprou).
 * `prazo(pago_em)` diz até quando o cliente pode desistir.
 */
exports.registrarVenda = async (tx, pedido, prazo) => {
  const quem = pedido.total_centavos > 0 && await quemIndicou(tx, pedido.user_id);
  if (!quem) return;
  const { rows: [antes] } = await tx.query(
    `SELECT count(*)::int AS pagos, (count(*) FILTER (WHERE status = 'pago' AND total_centavos > 0))::int AS valendo
     FROM orders WHERE user_id = $1 AND id <> $2 AND pago_em IS NOT NULL`, [pedido.user_id, pedido.id]);
  if (antes.valendo) return;   // compra devolvida não conta como primeira
  if (!antes.pagos && await beneficios.usado(quem.emailDoCliente, ['desconto'], tx)) {
    // Já era cliente, com outra conta do mesmo e-mail: o link deixa de valer de vez, mesmo que ele devolva esta compra
    await tx.query('UPDATE users SET origem = NULL WHERE id = $1', [pedido.user_id]);
    return;
  }
  await gravar(tx, quem, pedido, prazo(pedido.pago_em));
};

/** Dinheiro devolvido: se a compra tinha comissão, a vez passa para a compra mais antiga do cliente que continua valendo. */
exports.passarAdiante = async (tx, devolvido, prazo) => {
  const { rows: [proxima] } = await tx.query(
    `SELECT o.* FROM orders o LEFT JOIN subscriptions s ON s.id = o.subscription_id
     WHERE o.user_id = $1 AND o.status = 'pago' AND o.total_centavos > 0 AND (s.id IS NULL OR s.pedido_inicial_id = o.id)
       AND EXISTS (SELECT 1 FROM comissoes WHERE order_id = $2)
     ORDER BY o.pago_em LIMIT 1`, [devolvido.user_id, devolvido.id]);
  const quem = proxima && await quemIndicou(tx, devolvido.user_id);
  if (quem) await gravar(tx, quem, proxima, prazo(proxima.pago_em));
};

const contaExcluida = (id) => `Conta excluída #${id.slice(0, 8)}`;

/** Aba Comissões do painel: quem indica (e quem pode indicar), quanto falta pagar e as últimas vendas. */
exports.painel = async () => {
  const [pessoas, totais, vendas] = await Promise.all([
    db.query(`SELECT u.id, u.nome, u.email, u.email_verificado, u.cargo, u.ativo, u.comissao_pct, u.codigo_indicacao, ${CLIENTES} AS clientes,
                (SELECT count(*)::int FROM users c WHERE c.origem = u.codigo_indicacao) AS cadastros
              FROM users u WHERE u.codigo_indicacao IS NOT NULL OR u.cargo IN ('parceiro', 'colaborador')
                OR EXISTS (SELECT 1 FROM comissoes c WHERE c.user_id = u.id)
              ORDER BY u.nome`),
    db.query(`${TOTAIS} GROUP BY user_id`),
    db.query(`SELECT v.*, CASE WHEN q.ativo THEN q.nome END AS quem, c.nome AS cliente, CASE WHEN c.ativo THEN c.email END AS cliente_email FROM (${VENDAS}) v
                JOIN users q ON q.id = v.user_id JOIN users c ON c.id = v.cliente_id
              ORDER BY v.created_at DESC LIMIT 200`),
  ]);
  const porPessoa = new Map(totais.rows.map((t) => [t.user_id, t]));
  return {
    pessoas: pessoas.rows.map((u) => {
      const t = porPessoa.get(u.id);
      const papel = papelDe(u);
      return { id: u.id, nome: u.ativo ? u.nome : contaExcluida(u.id), email: u.ativo ? u.email : null, emailConfirmado: u.email_verificado,
        ativa: u.ativo, papel: papel || 'equipe', nivel: papel === 'parceiro' ? cargos.nivelPorClientes(u.clientes) : null, clientes: u.clientes,
        codigo: u.codigo_indicacao, percentual: percentualDe(u), faixa: faixaDe(u), cadastros: u.cadastros,
        vendas: t?.vendas || 0, ...totaisPublicos(t), idsAPagar: t?.ids || [] };
    }),
    vendas: vendas.rows.map((v) => ({ ...vendaPublica(v), quem: v.quem || contaExcluida(v.user_id), cliente: v.cliente, clienteEmail: v.cliente_email })),
  };
};

/** Só o dono. Vale para as próximas vendas. */
exports.mudarPercentual = async (id, percentual) => {
  const u = await users.findById(id);
  if (!u?.ativo) throw new AppError('Conta não encontrada.', 404);
  const papel = papelDe(u);
  if (!papel) throw new AppError('Essa conta é da equipe da NF, e a comissão é para quem está de fora.', 409);
  const { rows: [{ clientes }] } = await db.query(`SELECT ${CLIENTES} AS clientes FROM users u WHERE id = $1`, [id]);
  const { min, max } = faixaDe({ ...u, clientes });
  if (percentual < min || percentual > max) throw new AppError(`${papel === 'parceiro' ? `Parceiro com ${clientes} cliente${clientes === 1 ? '' : 's'}` : 'Quem indica sem ser parceiro'} recebe de ${min}% a ${max}%.`, 422, 'percentual');
  await db.query('UPDATE users SET comissao_pct = $2 WHERE id = $1', [id, percentual]);
};

/** Marca como pagas (ou desfaz) exatamente as vendas que estavam na tela. Se alguma mudou nesse meio-tempo, não marca nenhuma. */
exports.marcar = (ids, paga, quemMarcou) => db.transaction(async (tx) => {
  await tx.query('SELECT id FROM comissoes WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids]);
  const { rows } = await tx.query(`SELECT id FROM (${VENDAS}) v WHERE id = ANY($1::uuid[]) AND situacao = ANY($2::text[])`,
    [ids, paga ? ['a_pagar'] : ['paga', 'devolvida']]);
  if (rows.length !== new Set(ids).size) {
    throw new AppError('Alguma venda mudou desde que você abriu a lista. Confira os valores de novo.', 409);
  }
  await tx.query(
    `UPDATE comissoes SET paga_em = CASE WHEN $2::boolean THEN now() END, paga_por = CASE WHEN $2::boolean THEN $3::uuid END
     WHERE id = ANY($1::uuid[])`, [ids, paga, quemMarcou]);
});

/** Comissões pagas no formato de `expenses`, para entrar nas contas do painel e do NeuraMetrics. */
exports.comoDespesas = async () => (await db.query(
  `SELECT 'marketing' AS categoria, sum(valor_centavos)::int AS valor_centavos, date_trunc('month', paga_em) AS mes, false AS recorrente
   FROM comissoes WHERE paga_em IS NOT NULL GROUP BY 3`)).rows;

/**
 * A conta vai ser excluída: solta os clientes que vieram pelo link (o código tem o primeiro nome da pessoa). Se a NF ainda
 * deve comissão a ela, o contato fica num chamado do Suporte, só para acertar. Devolve se ficou algo em aberto.
 */
exports.encerrar = async ({ id, nome, email }, tx) => {
  await tx.query('UPDATE users SET origem = NULL WHERE origem = (SELECT codigo_indicacao FROM users WHERE id = $1)', [id]);
  const { rows: [t] } = await tx.query(`${TOTAIS} WHERE user_id = $1 GROUP BY user_id`, [id]);
  if (!t?.aguardando && !t?.a_pagar) return false;
  await tx.query('INSERT INTO support_tickets (conversa_id, user_id, email, resumo) VALUES ($1, $2, $3, $4)', [`comissao-${id}`, id, email,
    `COMISSÃO de uma conta excluída. ${nome} excluiu a conta e ainda tem comissão para receber. Na aba Comissões, é a "${contaExcluida(id)}": `
    + 'veja o valor lá, combine o pagamento por este e-mail e, no fim, feche este chamado.']);
  return true;
};

/** O chamado com o contato de quem excluiu a conta some quando não há mais comissão a acertar (30 dias depois da última paga). */
exports.limpar = () => db.query(
  `DELETE FROM support_tickets t WHERE t.conversa_id LIKE 'comissao-%' AND NOT EXISTS (SELECT 1 FROM (${VENDAS}) v
     WHERE t.conversa_id = 'comissao-' || v.user_id
       AND (v.situacao IN ('aguardando', 'a_pagar') OR v.paga_em > now() - interval '30 days'))`);
