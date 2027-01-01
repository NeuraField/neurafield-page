/** Link de indicação e comissão de parceiros e colaboradores: quem ganha, quanto, quando libera e quem pode mexer. */
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

let t; let env; let dono; let email;
const alertas = [];
before(async () => {
  t = await require('../helpers/setup').iniciar();
  env = require('../../src/config/env');
  email = require('../../src/services/email.service');
  const original = email.enviarAlertaPagamento;
  email.enviarAlertaPagamento = async (para, d) => { alertas.push(d); return original(para, d); };
  dono = await conta('chefe@example.com');   // ADMIN_EMAILS dos testes = dono
});
after(async () => { await t.encerrar(); });
beforeEach(() => { alertas.length = 0; });

async function conta(mail, { nome = 'Pessoa', origem, confirmado = true } = {}) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome, email: mail, senha: 'senhaForte123', origem } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  if (confirmado) await t.confirmarEmail(mail);
  return { token: r.data.token, id: r.data.usuario.id, email: mail };
}
const darCargo = async (c, cargo) => assert.equal(
  (await t.api('PUT', '/nf-painel/equipe', { token: dono.token, body: { email: c.email, cargo } })).status, 200);
const minhas = async (c) => (await t.api('GET', '/indicacoes', { token: c.token })).data;
const painel = async () => (await t.api('GET', '/nf-painel/comissoes', { token: dono.token })).data;
const noPainel = async (c) => (await painel()).pessoas.find((p) => p.id === c.id);
const mudar = (c, percentual, token = dono.token) => t.api('PUT', `/nf-painel/comissoes/pessoas/${c.id}`, { token, body: { percentual } });
const marcar = (ids, paga = true, token = dono.token) => t.api('PATCH', '/nf-painel/comissoes', { token, body: { ids, paga } });

/** Conta de quem indica, já com o link. */
async function quemIndica(mail, cargo, nome = 'José da Silva') {
  const c = await conta(mail, { nome });
  if (cargo) await darCargo(c, cargo);
  const r = await t.api('POST', '/indicacoes', { token: c.token });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return { ...c, codigo: r.data.codigo };
}
const PLANO = { tipo: 'plano', slug: 'essencial', ciclo: 'mensal' };   // R$ 59,90
const webhook = (id) => t.api('POST', `/pagamentos/webhook?data.id=${id}&type=payment`, { body: { type: 'payment', data: { id } } });
async function comprar(c, item = PLANO) {
  const r = await t.api('POST', '/pedidos/checkout', { token: c.token, body: { itens: [item] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const p = await t.pagarAssinatura(c.token, r.data.pedido.id);
  assert.equal(p.data.pedido.status, 'pago', JSON.stringify(p.data));
  return (await t.db.query('SELECT * FROM orders WHERE id = $1', [r.data.pedido.id])).rows[0];
}
/** O que o Mercado Pago avisa depois sobre um pagamento já feito: 'refunded', 'in_mediation' (disputa) ou 'approved' de novo. */
const avisar = (pedido, status) => { t.pagamentosFalsos.get(pedido.gateway_payment_id).status = status; return webhook(pedido.gateway_payment_id); };
const estornar = (pedido) => avisar(pedido, 'refunded');
const desistir = async (c, pedido) => assert.equal((await t.api('POST', `/pedidos/${pedido.id}/desistir`, { token: c.token, body: {} })).status, 200);
const mudarChamado = (pedido, status) => t.db.query('UPDATE support_tickets SET status = $2 WHERE conversa_id = $1', [`desistencia-${pedido.id}`, status]);
const excluirConta = async (c) => assert.equal(
  (await t.api('DELETE', '/usuarios/conta', { token: c.token, body: { senha: 'senhaForte123', confirmacao: 'EXCLUIR' } })).status, 200);
const limpeza = () => require('../../src/jobs/tarefas').limpeza();
const passouOPrazo = (pedido) => t.db.query("UPDATE comissoes SET libera_em = now() - interval '1 minute' WHERE order_id = $1", [pedido.id]);
const doPedido = async (pedido) => (await t.db.query('SELECT * FROM comissoes WHERE order_id = $1', [pedido.id])).rows;

test('o link: qualquer conta de fora com o e-mail confirmado cria o seu, e ele não muda', async () => {
  const c = await conta('ana.link@example.com', { nome: 'Ângela Souza', confirmado: false });
  assert.deepEqual(await minhas(c), { papel: 'colaborador', nivel: null, clientes: 0, percentual: 10, codigo: null, cadastros: 0,
    totais: { aguardando: 0, a_pagar: 0, paga: 0 }, vendas: [] });
  const antes = await t.api('POST', '/indicacoes', { token: c.token });
  assert.equal(antes.status, 403);
  assert.match(antes.data.erro, /Confirme seu e-mail/);

  await t.confirmarEmail(c.email);
  const r = await t.api('POST', '/indicacoes', { token: c.token });
  assert.match(r.data.codigo, /^angela-[a-z2-9]{4}$/);
  assert.equal((await t.api('POST', '/indicacoes', { token: c.token })).data.codigo, r.data.codigo);
  assert.equal((await t.api('GET', '/indicacoes')).status, 401);
  assert.equal((await t.api('POST', '/indicacoes', { token: dono.token })).status, 409, 'conta da equipe não recebe comissão');
});

test('primeira compra paga gera a comissão; renovação, segunda compra e aviso repetido não', async () => {
  const jose = await quemIndica('jose@example.com');
  const cliente = await conta('cliente1@example.com', { origem: jose.codigo.toUpperCase() });
  const pedido = await comprar(cliente);
  await webhook(pedido.gateway_payment_id);

  let m = await minhas(jose);
  assert.equal(m.cadastros, 1);
  assert.equal(m.vendas.length, 1);
  assert.equal(m.vendas[0].base, 5990);
  assert.equal(m.vendas[0].valor, 599);
  assert.equal(m.vendas[0].situacao, 'aguardando');
  assert.deepEqual(m.totais, { aguardando: 599, a_pagar: 0, paga: 0 });
  assert.ok(new Date(m.vendas[0].liberaEm) - Date.now() > 7 * 86400000, 'só depois do prazo de desistência');
  assert.ok(!JSON.stringify(m).includes('cliente1'), 'quem indica não vê quem é o cliente');

  const { rows: [sub] } = await t.db.query('SELECT id FROM subscriptions WHERE user_id = $1', [cliente.id]);
  t.pagamentosFalsos.set('renova-1', { id: 'renova-1', status: 'approved', pedidoId: `sub:${sub.id}`, valorCentavos: 5990, moeda: 'BRL' });
  await webhook('renova-1');
  assert.equal((await t.db.query("SELECT 1 FROM orders WHERE user_id = $1 AND status = 'pago'", [cliente.id])).rows.length, 2);
  await comprar(cliente, { ...PLANO, slug: 'core' });   // subiu de plano
  m = await minhas(jose);
  assert.equal(m.vendas.length, 1);
  assert.equal((await comprar(await conta('semlink@example.com'))).status, 'pago');
  assert.equal((await painel()).vendas.filter((v) => v.clienteEmail === 'semlink@example.com').length, 0);
});

test('a comissão é sobre o que o cliente pagou de verdade, já com o desconto da primeira compra', async () => {
  const quem = await quemIndica('desconto@example.com');
  env.DESCONTO_PRIMEIRA_COMPRA = 20;
  try {
    const pedido = await comprar(await conta('comdesconto@example.com', { origem: quem.codigo }));
    const [c] = await doPedido(pedido);
    assert.equal(c.base_centavos, 4792);
    assert.equal(c.valor_centavos, 479, 'arredonda para baixo');
  } finally { env.DESCONTO_PRIMEIRA_COMPRA = 0; }
});

test('faixas: quem indica de 10% a 30%, parceiro de 20% a 50%, e a mudança só vale para as próximas vendas', async () => {
  const colab = await quemIndica('colab@example.com', 'colaborador');
  const parceiro = await quemIndica('empresa@example.com', 'parceiro', 'Padaria Boa');
  const primeira = await comprar(await conta('p1@example.com', { origem: parceiro.codigo }));
  assert.equal((await doPedido(primeira))[0].percentual, 20, 'o parceiro começa no nível 1');

  for (const [quem, baixo, fora, dentro] of [[colab, 9, 31, 30], [parceiro, 19, 51, 50]]) {
    for (const pct of [baixo, fora]) assert.equal((await mudar(quem, pct)).status, 422, `${pct}%`);
    assert.equal((await mudar(quem, 12.5)).status, 400);
    assert.equal((await mudar(quem, dentro)).status, 200);
    assert.equal((await minhas(quem)).percentual, dentro);
  }
  const segunda = await comprar(await conta('p2@example.com', { origem: parceiro.codigo }));
  assert.equal((await doPedido(segunda))[0].valor_centavos, 2995);
  assert.equal((await doPedido(primeira))[0].valor_centavos, 1198, 'a venda antiga não muda');

  // Deixou de ser parceiro: no máximo a faixa do colaborador
  await t.api('DELETE', `/nf-painel/equipe/${parceiro.id}`, { token: dono.token });
  assert.deepEqual([(await minhas(parceiro)).papel, (await minhas(parceiro)).percentual], ['colaborador', 30]);
  // Entrou para a equipe: não ganha mais, mas o que já vendeu continua lá
  await darCargo(parceiro, 'membro');
  const terceira = await comprar(await conta('p3@example.com', { origem: parceiro.codigo }));
  assert.equal((await doPedido(terceira)).length, 0);
  assert.deepEqual([(await minhas(parceiro)).papel, (await minhas(parceiro)).vendas.length], ['equipe', 2]);
  assert.equal((await mudar(parceiro, 20)).status, 409);
});

test('níveis do parceiro: 3 e 10 clientes sobem a comissão e os produtos, e dinheiro devolvido faz descer', async () => {
  const { atualizarNiveis } = require('../../src/services/indicacoes.service');
  const parceiro = await quemIndica('niveis@example.com', 'parceiro', 'Mercado Bom');
  const estado = async () => { const m = await minhas(parceiro); return [m.nivel, m.clientes, m.percentual]; };
  const plano = async () => (await t.api('GET', '/usuarios/perfil', { token: parceiro.token })).data.usuario.nivel;
  const pedidos = [];
  const trazer = async (n) => {
    for (let i = 0; i < n; i += 1) pedidos.push(await comprar(await conta(`niv${pedidos.length}@example.com`, { origem: parceiro.codigo })));
  };
  await trazer(3);
  assert.deepEqual(await estado(), [1, 0, 20], 'dentro dos 7 dias ainda não conta');
  await Promise.all(pedidos.slice(0, 2).map(passouOPrazo));
  assert.deepEqual(await estado(), [1, 2, 20]);
  assert.equal(await plano(), 'essencial');

  await passouOPrazo(pedidos[2]);
  await atualizarNiveis();   // a tarefa de rotina, sem a pessoa abrir a tela
  assert.equal(await plano(), 'core');
  assert.deepEqual(await estado(), [2, 3, 35]);
  assert.equal(await atualizarNiveis(), 0, 'rodar de novo não muda nada');
  await trazer(1);
  assert.equal((await doPedido(pedidos[3]))[0].percentual, 35, 'a próxima venda já sai no nível novo');
  assert.equal((await doPedido(pedidos[0]))[0].percentual, 20, 'e as antigas ficam');

  assert.equal((await mudar(parceiro, 30)).status, 422, 'menos do que o nível dá, não');
  assert.equal((await mudar(parceiro, 40)).status, 200, 'mais, pode');
  assert.deepEqual(await estado(), [2, 3, 40]);

  await trazer(6);
  await Promise.all(pedidos.slice(3).map(passouOPrazo));
  assert.deepEqual(await estado(), [3, 10, 50]);
  const p = await noPainel(parceiro);
  assert.deepEqual([p.nivel, p.clientes, p.faixa], [3, 10, { min: 50, max: 50 }]);

  await estornar(pedidos[9]);
  assert.deepEqual(await estado(), [2, 9, 40]);
  for (const x of pedidos.slice(2, 9)) await estornar(x);
  await atualizarNiveis();
  assert.equal(await plano(), 'essencial');
  assert.deepEqual(await estado(), [1, 2, 40], 'o que o dono deu a mais continua');
});

test('quem já trouxe clientes e vira parceiro começa no nível certo; sem ser parceiro não tem nível', async () => {
  const quem = await quemIndica('virou@example.com');
  for (let i = 0; i < 3; i += 1) await passouOPrazo(await comprar(await conta(`virou${i}@example.com`, { origem: quem.codigo })));
  let m = await minhas(quem);
  assert.deepEqual([m.nivel, m.clientes, m.percentual], [null, 3, 10]);
  await darCargo(quem, 'parceiro');
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: quem.token })).data.usuario.nivel, 'core');
  m = await minhas(quem);
  assert.deepEqual([m.nivel, m.percentual], [2, 35]);
});

test('comprar pelo próprio link não vale, nem com outra conta do mesmo e-mail', async () => {
  const quem = await quemIndica('esperto@example.com');
  const pedido = await comprar(await conta('esperto+2@example.com', { origem: quem.codigo }));
  assert.equal((await doPedido(pedido)).length, 0);
});

test('reembolso cancela a comissão, e a compra seguinte do mesmo cliente volta a valer', async () => {
  const quem = await quemIndica('refund@example.com');
  const cliente = await conta('devolveu@example.com', { origem: quem.codigo });
  const pedido = await comprar(cliente);
  await estornar(pedido);
  const m = await minhas(quem);
  assert.equal(m.vendas[0].situacao, 'cancelada');
  assert.deepEqual(m.totais, { aguardando: 0, a_pagar: 0, paga: 0 });
  await passouOPrazo(pedido);
  assert.equal((await marcar([m.vendas[0].id])).status, 409, 'não dá para pagar uma venda cancelada');

  await comprar(cliente);
  assert.deepEqual((await minhas(quem)).vendas.map((v) => v.situacao), ['aguardando', 'cancelada']);
  assert.equal((await noPainel(quem)).vendas, 1);
});

test('trocou de plano antes de o reembolso do primeiro sair: a comissão passa para a compra que ficou', async () => {
  const quem = await quemIndica('troca@example.com');
  const cliente = await conta('trocou@example.com', { origem: quem.codigo });
  const bot = await comprar(cliente, { tipo: 'produto', slug: 'neurabot', ciclo: 'mensal' });
  await desistir(cliente, bot);
  const essencial = await comprar(cliente);
  const core = await comprar(cliente, { ...PLANO, slug: 'core' });
  const aguardando = async () => (await minhas(quem)).totais.aguardando;
  assert.equal(await aguardando(), 499, 'a primeira ainda está paga: só ela conta');

  await estornar(bot);
  await webhook(bot.gateway_payment_id);
  assert.equal(await aguardando(), 599, 'passou para o Essencial, uma vez só');
  await estornar(essencial);
  assert.equal(await aguardando(), 1199, 'e dele para o Core');
  await estornar(core);
  assert.equal(await aguardando(), 0);

  // Reembolso de uma compra que não tinha comissão não cria nem tira nada
  const outro = await conta('trocou2@example.com', { origem: quem.codigo });
  await comprar(outro);
  await estornar(await comprar(outro, { ...PLANO, slug: 'core' }));
  assert.equal(await aguardando(), 599);
});

test('disputa no Mercado Pago segura a comissão, sem tirar o acesso do cliente', async () => {
  const quem = await quemIndica('disputa@example.com');
  const cliente = await conta('disputou@example.com', { origem: quem.codigo });
  const pedido = await comprar(cliente);
  await passouOPrazo(pedido);
  const venda = async () => (await minhas(quem)).vendas[0];
  const { id } = await venda();
  assert.equal((await venda()).situacao, 'a_pagar');

  await avisar(pedido, 'in_mediation');
  assert.equal((await venda()).situacao, 'aguardando');
  assert.equal((await marcar([id])).status, 409);
  assert.equal((await t.db.query('SELECT plano FROM users WHERE id = $1', [cliente.id])).rows[0].plano, 'essencial');
  await avisar(pedido, 'approved');
  assert.equal((await venda()).situacao, 'a_pagar', 'a NF ganhou a disputa');
  await avisar(pedido, 'charged_back');
  assert.equal((await venda()).situacao, 'cancelada', 'a NF perdeu a disputa');
});

test('cliente que pediu reembolso e excluiu a conta: a comissão espera até a equipe resolver', async () => {
  const quem = await quemIndica('espera@example.com');
  const cliente = await conta('saiu.antes@example.com', { origem: quem.codigo });
  const pedido = await comprar(cliente);
  await desistir(cliente, pedido);
  await mudarChamado(pedido, 'respondido');
  await passouOPrazo(pedido);
  await excluirConta(cliente);
  await limpeza();
  assert.equal((await minhas(quem)).vendas[0].situacao, 'aguardando', 'respondido não é devolvido');

  await estornar(pedido);
  await limpeza();
  assert.equal((await minhas(quem)).vendas[0].situacao, 'cancelada');
  assert.equal((await t.db.query('SELECT 1 FROM support_tickets WHERE conversa_id = $1', [`desistencia-${pedido.id}`])).rows.length, 0);
});

test('quem já foi cliente e volta com uma conta nova não conta como primeira compra', async () => {
  const quem = await quemIndica('volta@example.com');
  const antigo = await conta('antigo@example.com');
  await comprar(antigo);
  await excluirConta(antigo);
  const nova = await conta('antigo@example.com', { origem: quem.codigo });
  const pedido = await comprar(nova);
  assert.equal((await doPedido(pedido)).length, 0);
  // Devolver essa compra e comprar de novo não transforma a pessoa em cliente novo
  await estornar(pedido);
  assert.equal((await doPedido(await comprar(nova))).length, 0);
});

test('pagar: só depois do prazo e sem desistência aberta; entra nas despesas do mês e dá para desfazer', async () => {
  const quem = await quemIndica('receber@example.com');
  const cliente = await conta('comprou@example.com', { nome: 'Cliente Bom', origem: quem.codigo });
  const pedido = await comprar(cliente);
  const [{ id }] = (await minhas(quem)).vendas;
  assert.equal((await marcar([id])).status, 409, 'ainda no prazo de desistência');

  await desistir(cliente, pedido);
  await passouOPrazo(pedido);
  assert.equal((await minhas(quem)).vendas[0].situacao, 'aguardando', 'o cliente pediu para desistir');
  await mudarChamado(pedido, 'fechado');
  assert.deepEqual((await noPainel(quem)).idsAPagar, [id]);

  const visao = async () => (await t.api('GET', '/nf-painel?meses=1', { token: dono.token })).data.serie[0].despesas;
  const metrica = async () => (await t.api('GET', '/nf-painel/metricas?meses=2', { token: dono.token })).data;
  const antes = await visao();
  assert.equal((await marcar([id, '00000000-0000-4000-8000-000000000000'])).status, 409, 'uma errada: não marca nenhuma');
  assert.equal((await minhas(quem)).totais.a_pagar, 599);
  assert.equal((await marcar([id])).status, 200);
  assert.equal((await marcar([id])).status, 409, 'pagar de novo não');
  assert.deepEqual((await minhas(quem)).totais, { aguardando: 0, a_pagar: 0, paga: 599 });
  assert.equal(await visao(), antes + 599);
  assert.ok(JSON.stringify(await metrica()).includes('"marketing":599'));
  const venda = (await painel()).vendas.find((v) => v.id === id);
  assert.deepEqual([venda.cliente, venda.clienteEmail, venda.quem], ['Cliente Bom', 'comprou@example.com', 'José da Silva']);

  assert.equal((await marcar([id], false)).status, 200);
  assert.equal(await visao(), antes);
  await marcar([id]);
  // O cliente contestou depois que a comissão já tinha sido paga
  await estornar(pedido);
  const m = await minhas(quem);
  assert.equal(m.vendas[0].situacao, 'devolvida');
  assert.equal(m.totais.paga, 599, 'o dinheiro saiu');
  assert.equal((await marcar([id], false)).status, 200, 'quem indicou devolveu: desfaz');
  assert.equal((await minhas(quem)).vendas[0].situacao, 'cancelada');
});

test('painel: quem cuida do dinheiro vê e marca, só o dono muda a porcentagem, o resto não entra', async () => {
  const quem = await quemIndica('perm@example.com');
  const admin = await conta('admin.com@example.com'); await darCargo(admin, 'admin');
  const suporte = await conta('sup.com@example.com'); await darCargo(suporte, 'suporte');
  assert.equal((await t.api('GET', '/nf-painel/comissoes', { token: admin.token })).status, 200);
  assert.equal((await mudar(quem, 20, admin.token)).status, 403);
  for (const c of [suporte, quem]) {
    assert.equal((await t.api('GET', '/nf-painel/comissoes', { token: c.token })).status, 403);
    assert.equal((await marcar(['00000000-0000-4000-8000-000000000000'], true, c.token)).status, 403);
    assert.equal((await mudar(quem, 20, c.token)).status, 403);
  }
  assert.equal((await mudar({ id: '00000000-0000-4000-8000-000000000000' }, 20)).status, 404);
});

test('erro ao registrar a comissão não desfaz o pagamento do cliente e a equipe fica sabendo', async () => {
  const quem = await quemIndica('falha@example.com');
  const cliente = await conta('pagou.certo@example.com', { origem: quem.codigo });
  await t.db.query('ALTER TABLE comissoes RENAME TO comissoes_fora');
  let pedido;
  try { pedido = await comprar(cliente); } finally { await t.db.query('ALTER TABLE comissoes_fora RENAME TO comissoes'); }
  assert.equal((await t.db.query('SELECT plano FROM users WHERE id = $1', [cliente.id])).rows[0].plano, 'essencial');
  assert.equal((await doPedido(pedido)).length, 0);
  assert.deepEqual(alertas.map((a) => a.titulo), ['comissão não registrada']);
});

test('conta excluída: a comissão fica como registro, o nome sai do link e a equipe sabe quem procurar para pagar', async () => {
  const quem = await quemIndica('vai.sair@example.com');
  const cliente = await conta('ficou@example.com', { origem: quem.codigo });
  const pedido = await comprar(cliente);
  const dados = (await t.api('GET', '/seguranca/exportar-dados', { token: quem.token })).data;
  assert.equal(dados.indicacao.codigo, quem.codigo);
  assert.equal(dados.indicacao.vendas.length, 1);
  assert.deepEqual((await t.api('GET', '/seguranca/exportar-dados', { token: cliente.token })).data.indicacao, { veioPeloLink: quem.codigo });
  await require('../../src/services/seguranca.service').criarBackup(await require('../../src/repositories/users.repo').findById(cliente.id));

  await excluirConta(quem);
  const { rows: [u] } = await t.db.query('SELECT nome, codigo_indicacao, comissao_pct FROM users WHERE id = $1', [quem.id]);
  assert.deepEqual(u, { nome: 'Conta excluída', codigo_indicacao: null, comissao_pct: null });
  assert.equal((await t.db.query('SELECT origem FROM users WHERE id = $1', [cliente.id])).rows[0].origem, null);
  const { rows: copias } = await t.db.query('SELECT dados::text AS dados FROM user_backups WHERE user_id = $1', [cliente.id]);
  assert.equal(copias.length, 1);
  assert.ok(!copias[0].dados.includes(quem.codigo), 'o backup do cliente não guarda o nome de quem indicou');

  // O contato fica num chamado do Suporte, e o aviso (que também vai para o log) não leva dado pessoal
  assert.deepEqual(alertas.map((a) => a.titulo), ['comissão em aberto de uma conta excluída']);
  assert.ok(!/vai\.sair|José/.test(alertas[0].texto));
  const chamado = async () => (await t.db.query("SELECT email, resumo FROM support_tickets WHERE conversa_id = $1", [`comissao-${quem.id}`])).rows[0];
  await limpeza();
  assert.equal((await chamado()).email, 'vai.sair@example.com');

  await passouOPrazo(pedido);
  const p = await noPainel(quem);
  assert.deepEqual([p.ativa, p.email, p.a_pagar], [false, null, 599]);
  assert.ok((await chamado()).resumo.includes(p.nome), 'o nome no painel é o mesmo do chamado');
  assert.equal((await painel()).vendas.find((v) => v.id === p.idsAPagar[0]).quem, p.nome);
  assert.equal((await marcar(p.idsAPagar)).status, 200);
  await limpeza();
  assert.ok(await chamado(), 'o Pix pode não ter dado certo: fica mais um tempo');
  await t.db.query("UPDATE comissoes SET paga_em = now() - interval '31 days' WHERE order_id = $1", [pedido.id]);
  await limpeza();
  assert.equal(await chamado(), undefined);
});

test('trocou o e-mail e não confirmou: o painel avisa antes de alguém combinar o pagamento', async () => {
  const quem = await quemIndica('certo@example.com');
  assert.equal((await noPainel(quem)).emailConfirmado, true);
  // O que PATCH /usuarios/perfil grava (a rota tem limite por hora, e os outros testes já usaram)
  await t.db.query("UPDATE users SET email = 'errado@example.com', email_verificado = false WHERE id = $1", [quem.id]);
  const p = await noPainel(quem);
  assert.deepEqual([p.email, p.emailConfirmado], ['errado@example.com', false]);
});

test('chat de ajuda sem a IA: pergunta sobre comissão recebe a resposta da comissão', () => {
  const { respostaFaq } = require('../../src/services/suporte.service');
  for (const pergunta of ['Como recebo o pagamento da comissão?', 'Qual o valor da comissao?', 'Onde pego meu código de indicação?',
    'Quero divulgar a NF e ganhar comissão', 'Se eu indicar uma pessoa, ganho alguma coisa?', 'tem programa de afiliados?']) {
    const r = respostaFaq(pergunta);
    assert.match(r.resposta, /de 10% a 30%/, pergunta);
    assert.equal(r.transferir, false, pergunta);
  }
  assert.equal(respostaFaq('Quero falar com uma pessoa sobre a minha comissão').transferir, true);
  assert.equal(respostaFaq('quero uma pessoa').transferir, true);
  assert.match(respostaFaq('Pode me indicar um plano?').resposta, /dois planos/);
  assert.match(respostaFaq('Como viro parceiro?').resposta, /NeuraPartners/);
});
