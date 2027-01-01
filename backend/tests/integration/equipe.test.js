/** Equipe da NF (cargos e permissões do painel) e pedidos de parceria do NeuraPartners. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

let t;
let dono;
before(async () => {
  t = await require('../helpers/setup').iniciar();
  dono = await conta('chefe@example.com', { confirmado: false });   // ADMIN_EMAILS dos testes = dono
});
after(async () => { await t.encerrar(); });

async function conta(email, { confirmado = true } = {}) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Pessoa', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  if (confirmado) await t.confirmarEmail(email);
  return r.data;
}
const darCargo = (email, cargo) => t.api('PUT', '/nf-painel/equipe', { token: dono.token, body: { email, cargo } });
const perfil = async (token) => (await t.api('GET', '/usuarios/perfil', { token })).data.usuario;

test('e-mail de dono sem confirmar: entra na conta, mas não é dono e fica sabendo o que falta', async () => {
  const u = await perfil(dono.token);
  assert.equal(u.equipe, null);
  assert.equal(u.role, 'user');
  assert.equal(u.confirmarParaLiberar, true);
  const r = await t.api('GET', '/nf-painel/equipe', { token: dono.token });
  assert.equal(r.status, 403);
  assert.match(r.data.erro, /Confirme seu e-mail/);
  await t.confirmarEmail('chefe@example.com');
});

test('cargo só para quem confirmou o e-mail', async () => {
  await conta('semconfirmar@example.com', { confirmado: false });
  const r = await darCargo('semconfirmar@example.com', 'admin');
  assert.equal(r.status, 409);
  assert.match(r.data.erro, /não confirmou o e-mail/);
});

test('dono vem do ADMIN_EMAILS e tem todas as permissões', async () => {
  const u = await perfil(dono.token);
  assert.equal(u.equipe.cargo, 'dono');
  assert.ok(u.equipe.permissoes.includes('equipe'));
  const r = await t.api('GET', '/nf-painel/equipe', { token: dono.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.membros.some((m) => m.email === 'chefe@example.com' && m.cargo === 'dono'));
});

test('receita recorrente do painel soma só cliente: plano do dono e da equipe fica de fora', async () => {
  const receita = async () => (await t.api('GET', '/nf-painel', { token: dono.token })).data.receita.mrr;
  const antes = await receita();
  const daEquipe = await conta('daequipe@example.com');
  const cliente = await conta('cliente.pagante@example.com');
  assert.equal((await darCargo('daequipe@example.com', 'suporte')).status, 200);
  await t.db.query("UPDATE users SET plano = 'core' WHERE id = ANY($1)", [[dono.usuario.id, daEquipe.usuario.id]]);
  assert.equal(await receita(), antes, 'conta da NF não é receita');
  await t.db.query("UPDATE users SET plano = 'essencial' WHERE id = $1", [cliente.usuario.id]);
  const { rows: [p] } = await t.db.query("SELECT preco_mensal_centavos FROM plans WHERE slug = 'essencial'");
  assert.equal(await receita(), antes + Number(p.preco_mensal_centavos));
  await t.db.query("UPDATE users SET plano = 'gratuito' WHERE id = ANY($1)", [[dono.usuario.id, daEquipe.usuario.id, cliente.usuario.id]]);
});

test('admin: produtos de graça (Core) e o painel todo, menos a equipe', async () => {
  const fin = await conta('fin@example.com');
  assert.equal((await t.api('GET', '/nf-painel', { token: fin.token })).status, 403, 'cliente comum não entra no painel');

  assert.equal((await darCargo('fin@example.com', 'admin')).status, 200);
  const u = await perfil(fin.token);
  assert.equal(u.equipe.cargo, 'admin');
  assert.equal(u.proprietario, true);
  assert.equal(u.nivel, 'core');
  assert.equal(u.temAcessoManager, true);
  assert.deepEqual([...u.produtos].sort(), ['neurabot', 'neurasheet', 'neurawave']);

  assert.equal((await t.api('GET', '/nf-painel', { token: fin.token })).status, 200);
  assert.equal((await t.api('GET', '/nf-painel/despesas', { token: fin.token })).status, 200);
  assert.equal((await t.api('GET', '/nf-painel/suporte', { token: fin.token })).status, 200);
  assert.equal((await t.api('GET', '/nf-painel/equipe', { token: fin.token })).status, 403);
  assert.equal((await t.api('PUT', '/nf-painel/equipe', { token: fin.token, body: { email: 'fin@example.com', cargo: 'admin' } })).status, 403,
    'ninguém além do dono mexe na equipe');
  assert.notEqual((await t.api('POST', '/produtos', { token: fin.token, body: {} })).status, 403, 'admin edita o catálogo');
  // Equipe não faz teste grátis
  assert.equal((await t.api('POST', '/usuarios/teste-gratis', { token: fin.token })).status, 409);
});

test('suporte vê chamados e parcerias, mas não o financeiro; membro só usa os produtos', async () => {
  const sup = await conta('sup@example.com');
  await darCargo('sup@example.com', 'suporte');
  assert.equal((await t.api('GET', '/nf-painel/suporte', { token: sup.token })).status, 200);
  assert.equal((await t.api('GET', '/nf-painel/parceiros', { token: sup.token })).status, 200);
  assert.equal((await t.api('GET', '/nf-painel', { token: sup.token })).status, 403);

  const mem = await conta('membro@example.com');
  await darCargo('membro@example.com', 'membro');
  const u = await perfil(mem.token);
  assert.equal(u.equipe.cargo, 'membro');
  assert.equal(u.temAcessoManager, true);
  assert.equal((await t.api('GET', '/nf-painel/suporte', { token: mem.token })).status, 403);
});

test('equipe: e-mail sem conta, cargo "dono" e mexer no dono são recusados; remover tira o acesso', async () => {
  let r = await darCargo('ninguem@example.com', 'admin');
  assert.equal(r.status, 404);
  assert.equal((await darCargo('fin@example.com', 'dono')).status, 400);
  assert.equal((await darCargo('fin@example.com', 'financeiro')).status, 400, 'cargo que não existe mais');
  assert.equal((await darCargo('chefe@example.com', 'membro')).status, 409);

  const x = await conta('sai@example.com');
  await darCargo('sai@example.com', 'admin');
  assert.equal((await perfil(x.token)).role, 'admin');
  r = await t.api('DELETE', `/nf-painel/equipe/${x.usuario.id}`, { token: dono.token });
  assert.equal(r.status, 200);
  const u = await perfil(x.token);
  assert.equal(u.equipe, null);
  assert.equal(u.proprietario, false);
  assert.equal(u.temAcessoManager, false);
  assert.equal((await t.api('GET', '/nf-painel/suporte', { token: x.token })).status, 403);
});

const pedido = {
  nome: 'Marina Costa', empresa: 'Loja Exemplo', porte: 'pequena', sobre: 'Loja de roupas com venda online e física.',
  motivo: 'Queremos automatizar o atendimento dos nossos clientes.', oferece: 'Divulgação para nossos 20 mil seguidores.',
  recebe: 'Desconto no plano Core.', email: 'marina@example.com', telefone: '+55 (11) 98888-7777',
};

test('pedido de parceria: valida, grava e aparece no painel para quem tem a permissão', async () => {
  let r = await t.api('POST', '/parceiros/solicitacoes', { body: pedido });
  assert.equal(r.status, 201, JSON.stringify(r.data));

  assert.equal((await t.api('POST', '/parceiros/solicitacoes', { body: { ...pedido, porte: 'gigante' } })).status, 400);
  assert.equal((await t.api('POST', '/parceiros/solicitacoes', { body: { ...pedido, oferece: undefined } })).status, 400);
  assert.equal((await t.api('POST', '/parceiros/solicitacoes', { body: { ...pedido, telefone: 'abc' } })).status, 400);
  assert.equal((await t.api('POST', '/parceiros/solicitacoes', { body: { ...pedido, website: 'http://spam' } })).status, 400,
    'campo escondido preenchido = robô');

  r = await t.api('GET', '/nf-painel/parceiros', { token: dono.token });
  assert.equal(r.status, 200);
  const p = r.data.find((x) => x.empresa === 'Loja Exemplo');
  assert.ok(p);
  assert.equal(p.status, 'nova');
  assert.equal(p.redeSocial, null);

  assert.equal((await t.api('PATCH', `/nf-painel/parceiros/${p.id}`, { token: dono.token, body: { status: 'conversando' } })).status, 200);
  r = await t.api('GET', '/nf-painel/parceiros', { token: dono.token });
  assert.equal(r.data.find((x) => x.id === p.id).status, 'conversando');
  assert.equal((await t.api('PATCH', `/nf-painel/parceiros/${p.id}`, { token: dono.token, body: { status: 'sumiu' } })).status, 400);
});

test('parceiro em destaque: só aprovado e com autorização, sem vazar o contato', async () => {
  const logo = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64')}`;
  const ficha = { nome: 'Loja Exemplo', frase: 'Roupas para o dia a dia, na loja e online.', site: 'https://loja.example.com', logo, autorizado: true, noAr: true };
  const noSite = async () => (await t.api('GET', '/parceiros')).data;
  const { id } = (await t.api('GET', '/nf-painel/parceiros', { token: dono.token })).data.find((x) => x.empresa === 'Loja Exemplo');
  const salvar = (body, token = dono.token) => t.api('PUT', `/nf-painel/parceiros/${id}/destaque`, { token, body });
  const status = (st) => t.api('PATCH', `/nf-painel/parceiros/${id}`, { token: dono.token, body: { status: st } });

  assert.deepEqual(await noSite(), []);
  assert.equal((await salvar(ficha)).status, 409, 'ainda não foi aprovada');
  assert.equal((await status('aprovada')).status, 200);
  assert.deepEqual(await noSite(), [], 'aprovar não põe no site sozinho');

  assert.equal((await salvar({ ...ficha, autorizado: false })).status, 400, 'sem autorização não vai ao ar');
  assert.equal((await salvar({ ...ficha, site: 'javascript:alert(1)' })).status, 400);
  assert.equal((await salvar({ ...ficha, logo: 'data:image/png;base64,PHN2Zz4=' })).status, 422, 'não é PNG de verdade');
  const comum = await conta('curioso@example.com');
  assert.equal((await salvar(ficha, comum.token)).status, 403);

  let r = await salvar(ficha);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(await noSite(), [{ id, nome: ficha.nome, frase: ficha.frase, site: ficha.site, logo, nivel: null }], 'nem e-mail nem telefone');

  // Com a conta do mesmo e-mail como parceira, aparece o nível, e o mais alto vem primeiro
  const { rows: [pedido] } = await t.db.query('SELECT email FROM parcerias WHERE id = $1', [id]);
  await conta(pedido.email);
  await darCargo(pedido.email, 'parceiro');
  const { rows: [outra] } = await t.db.query(`INSERT INTO parcerias (nome, empresa, porte, sobre, motivo, oferece, recebe, email, telefone, status,
      destaque_nome, destaque_frase, autorizada_em, no_ar)
    SELECT nome, 'Outra', porte, sobre, motivo, oferece, recebe, 'outra@example.com', telefone, 'aprovada', 'Outra', 'Uma frase.', now() - interval '1 day', true
    FROM parcerias WHERE id = $1 RETURNING id`, [id]);
  await t.db.query('UPDATE users SET parceiro_nivel = 3 WHERE email = $1', [pedido.email]);
  assert.deepEqual((await noSite()).map((x) => [x.nome, x.nivel]), [[ficha.nome, 3], ['Outra', null]]);
  await t.db.query('DELETE FROM parcerias WHERE id = $1', [outra.id]);

  r = await salvar({ ...ficha, logo: undefined, frase: 'Outra frase sobre a loja.' });
  assert.equal(r.data.destaque.logo, logo, 'sem mandar logo, o atual fica');
  await status('recusada');
  assert.deepEqual(await noSite(), [], 'deixou de ser parceira, sai do site');
  assert.equal((await status('aprovada')).status, 200);
  assert.deepEqual(await noSite(), [], 'e não volta sozinha');
});

test('parceiro: três produtos de graça sem painel; colaborador: só a NeuraWave (Essencial)', async () => {
  const par = await conta('parceiro@example.com');
  await darCargo('parceiro@example.com', 'parceiro');
  let u = await perfil(par.token);
  assert.equal(u.equipe.cargo, 'parceiro');
  assert.equal(u.equipe.daEquipe, false);
  assert.equal(u.proprietario, false, 'parceiro não é conta da NF');
  assert.equal(u.nivel, 'essencial', 'o Core vem com o nível Pleno');
  assert.deepEqual([...u.produtos].sort(), ['neurabot', 'neurasheet', 'neurawave']);
  assert.equal((await t.api('GET', '/nf-painel/parceiros', { token: par.token })).status, 403);
  assert.equal((await t.api('POST', '/usuarios/teste-gratis', { token: par.token })).status, 409);

  const col = await conta('colab@example.com');
  await darCargo('colab@example.com', 'colaborador');
  u = await perfil(col.token);
  assert.equal(u.equipe.cargo, 'colaborador');
  assert.deepEqual(u.produtos, ['neurawave']);
  assert.equal(u.nivel, 'essencial');
  assert.equal(u.temAcessoManager, true);
  assert.equal((await t.api('GET', '/nf-painel', { token: col.token })).status, 403);
  const users = require('../../src/repositories/users.repo');
  assert.equal(users.planoNeuraflow(await users.findById(col.usuario.id)), 'essencial');
  assert.equal(users.planoNeuraflow(await users.findById(par.usuario.id)), 'essencial');
});
