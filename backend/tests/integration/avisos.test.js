/**
 * Avisos dos produtos (sino e e-mail), sincronia das contas com a neura-api, tarefas automáticas e tabela de planos.
 * A neura-api é um servidor local que guarda o que recebeu.
 */
const http = require('node:http');
const crypto = require('node:crypto');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const recebidos = [];
let resposta = () => ({ status: 200, corpo: { ativas: 1, encerradas: 0 } });
const falsa = http.createServer((req, res) => {
  const partes = [];
  req.on('data', (c) => partes.push(c));
  req.on('end', () => {
    recebidos.push({ metodo: req.method, url: req.url, headers: req.headers, corpo: Buffer.concat(partes).toString() });
    const r = resposta(req);
    res.writeHead(r.status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r.corpo));
  });
});

let t; let email; let tarefas; let sincronia;
const enviados = [];
before(async () => {
  await new Promise((r) => { falsa.listen(0, r); });
  process.env.NEURAFLOW_URL = `http://127.0.0.1:${falsa.address().port}`;
  process.env.NEURAFLOW_CHAVE_SERVICO = 'chave-teste';
  process.env.OWNER_EMAILS = 'dona@example.com';
  t = await require('../helpers/setup').iniciar();
  email = require('../../src/services/email.service');
  tarefas = require('../../src/jobs/tarefas');
  sincronia = require('../../src/services/sincronia.service');
  email.enviarAvisoProduto = async (user, a) => { enviados.push({ para: user.email, ...a }); return true; };
});
after(async () => { await t.encerrar(); falsa.close(); });

async function conta(mail, { confirmado = true, sql } = {}) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Cliente', email: mail, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  if (confirmado) await t.confirmarEmail(mail);
  if (sql) await t.db.query(`UPDATE users SET ${sql} WHERE id = $1`, [r.data.usuario.id]);
  return { token: r.data.token, id: r.data.usuario.id };
}
const evento = (usuario, extra = {}) => ({ id: crypto.randomUUID().replaceAll('-', ''), usuario, tipo: 'pediu_humano',
  titulo: 'Um cliente quer falar com você', texto: 'Maria: quero falar com uma pessoa', link: '/neuramanager/neurabot', ...extra });
const mandar = (body, chave = 'chave-teste') => t.api('POST', '/interno/eventos', { body, headers: { 'X-NF-Chave-Servico': chave } });

test('POST /interno/eventos: exige a chave, grava uma vez só e responde 404 para conta que não existe', async () => {
  const c = await conta('dono-loja@example.com');
  assert.equal((await mandar(evento(c.id), 'errada')).status, 401);
  assert.equal((await t.api('POST', '/interno/eventos', { body: evento(c.id) })).status, 401);
  assert.equal((await mandar(evento(crypto.randomUUID()))).status, 404);

  const e = evento(c.id);
  assert.equal((await mandar(e)).status, 200);
  assert.equal((await mandar(e)).status, 200, 'repetido não é erro');
  assert.equal(enviados.length, 1, 'e não manda outro e-mail');

  let r = await t.api('GET', '/notificacoes', { token: c.token });
  assert.equal(r.status, 200);
  assert.equal(r.data.naoLidas, 1);
  assert.equal(r.data.itens.length, 1);
  assert.deepEqual(Object.keys(r.data.itens[0]).sort(), ['criadoEm', 'id', 'lida', 'link', 'texto', 'tipo', 'titulo']);
  assert.equal((await t.api('POST', '/notificacoes/lidas', { token: c.token })).status, 200);
  r = await t.api('GET', '/notificacoes', { token: c.token });
  assert.equal(r.data.naoLidas, 0);
  assert.equal(r.data.itens[0].lida, true);

  const outro = await conta('outra-loja@example.com');
  assert.equal((await t.api('GET', '/notificacoes', { token: outro.token })).data.itens.length, 0);
  assert.equal((await t.api('GET', '/notificacoes')).status, 401);
});

test('o link do aviso só pode ser um caminho do site', async () => {
  const c = await conta('links@example.com');
  for (const link of ['https://mau.com', '//mau.com', '/\\mau.com', 'javascript:alert(1)', '/a b']) {
    assert.equal((await mandar(evento(c.id, { link }))).status, 400, link);
  }
  assert.equal((await mandar(evento(c.id, { link: '/neuramanager/neurabot?conversa=whatsapp:55' }))).status, 200);
});

test('e-mail do aviso respeita as preferências e só vai para endereço confirmado', async () => {
  const c = await conta('prefs@example.com');
  const pref = (produto, notificacoes) => t.db.query(
    `INSERT INTO product_settings (user_id, produto, config) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (user_id, produto) DO UPDATE SET config = EXCLUDED.config`, [c.id, produto, JSON.stringify({ notificacoes })]);
  enviados.length = 0;
  await pref('neurabot', { email: false });
  await mandar(evento(c.id));
  assert.equal(enviados.length, 0, 'desligou os e-mails do NeuraBot');
  await mandar(evento(c.id, { tipo: 'post_erro', link: '/neuramanager/neurawave' }));
  assert.equal(enviados.length, 1, 'os da NeuraWave continuam');
  await pref('neurabot', { email: true, alertas: false });
  await mandar(evento(c.id, { tipo: 'cota' }));
  assert.equal(enviados.length, 1, 'alerta de limite desligado');
  await mandar(evento(c.id));
  assert.equal(enviados.length, 2);
  assert.equal((await t.api('GET', '/notificacoes', { token: c.token })).data.itens.length, 4, 'no sino aparecem todos');

  const sem = await conta('semconfirmar@example.com', { confirmado: false });
  await mandar(evento(sem.id));
  assert.equal(enviados.length, 2);
});

test('sincronizarContas manda todo mundo que tem ou já teve acesso, sem X-NF-Usuario', async () => {
  const dona = await conta('dona@example.com');
  const membro = await conta('membro@example.com', { sql: "cargo = 'membro'" });
  const colab = await conta('colab@example.com', { sql: "cargo = 'colaborador'" });
  const core = await conta('core@example.com', { sql: "plano = 'core', plano_expira_em = now() + interval '5 days'" });
  const venceu = await conta('venceu@example.com', { sql: "plano = 'essencial', plano_expira_em = now() - interval '1 day'" });
  const avulso = await conta('avulso@example.com');
  await t.db.query(`INSERT INTO user_products (user_id, product_id) SELECT $1, id FROM products WHERE slug = 'neurasheet'`, [avulso.id]);
  const nunca = await conta('nunca@example.com');

  recebidos.length = 0;
  await sincronia.sincronizarContas();
  assert.equal(recebidos.length, 1);
  const [r] = recebidos;
  assert.equal(`${r.metodo} ${r.url}`, 'POST /v1/admin/contas');
  assert.equal(r.headers['x-nf-chave-servico'], 'chave-teste');
  assert.equal(r.headers['x-nf-usuario'], undefined);
  const contas = Object.fromEntries(JSON.parse(r.corpo).contas.map((c) => [c.usuario, c]));
  const todos = ['neurabot', 'neurasheet', 'neurawave'];
  assert.deepEqual(contas[dona.id], { usuario: dona.id, plano: 'proprietario', produtos: todos });
  assert.deepEqual(contas[membro.id], { usuario: membro.id, plano: 'core', produtos: todos });
  assert.deepEqual(contas[colab.id], { usuario: colab.id, plano: 'essencial', produtos: ['neurawave'] });
  assert.deepEqual(contas[core.id], { usuario: core.id, plano: 'core', produtos: todos });
  assert.deepEqual(contas[avulso.id], { usuario: avulso.id, plano: 'gratuito', produtos: ['neurasheet'] });
  assert.deepEqual(contas[venceu.id], { usuario: venceu.id, plano: 'gratuito', produtos: [] });
  assert.equal(contas[nunca.id], undefined);

  // Uma conta só, logo depois da mudança de plano
  recebidos.length = 0;
  assert.equal(await sincronia.sincronizarConta(venceu.id), true);
  assert.equal(recebidos[0].headers['x-nf-usuario'], venceu.id);
  assert.equal(recebidos[0].headers['x-nf-plano'], 'gratuito');
  assert.equal(recebidos[0].headers['x-nf-produtos'], '');
  resposta = () => ({ status: 500, corpo: {} });
  assert.equal(await sincronia.sincronizarConta(venceu.id), false, 'falha não vira erro para quem chamou');
  await assert.rejects(sincronia.sincronizarContas());
  resposta = () => ({ status: 200, corpo: { ativas: 1, encerradas: 0 } });
});

test('aviso de teste acabando sai uma vez só; se o envio falhar, tenta de novo', async () => {
  await conta('acabando@example.com', { sql: "plano = 'teste', plano_expira_em = now() + interval '1 hour'" });
  await conta('comecou@example.com', { sql: "plano = 'teste', plano_expira_em = now() + interval '6 days'" });
  const original = email.enviarTesteAcabando;
  const para = [];
  let funciona = false;
  email.enviarTesteAcabando = async (u) => { para.push(u.email); return funciona; };
  try {
    assert.equal(await tarefas.avisoFimDoTeste(), 0);
    funciona = true;
    assert.equal(await tarefas.avisoFimDoTeste(), 1);
    assert.equal(await tarefas.avisoFimDoTeste(), 0);
    assert.deepEqual(para, ['acabando@example.com', 'acabando@example.com']);
  } finally { email.enviarTesteAcabando = original; }
});

test('backup automático para na primeira falha dos produtos, e a tarefa do dia não repete', async () => {
  resposta = () => ({ status: 503, corpo: { erro: 'fora' } });
  recebidos.length = 0;
  assert.equal(await tarefas.backups(), 0);
  assert.equal(recebidos.length, 1, 'não insiste conta por conta');
  resposta = () => ({ status: 200, corpo: { planilhas: [] } });
  assert.ok(await tarefas.backups() >= 2);
  assert.equal(await tarefas.backups(), 0, 'quem já tem o de hoje fica de fora');

  const { umaVezPorDia } = require('../../src/services/contadores.service');
  let n = 0;
  await assert.rejects(umaVezPorDia('x', async () => { n += 1; throw new Error('falhou'); }));
  await umaVezPorDia('x', async () => { n += 1; });
  await umaVezPorDia('x', async () => { n += 1; });
  assert.equal(n, 2);
  await tarefas.limpeza();
});

test('tabela de planos responde sem chamar a neura-api', async () => {
  recebidos.length = 0;
  resposta = () => { throw new Error('não era para chamar'); };
  const { marcarAcordada } = require('../../src/services/neuraflow.service');
  const agora = Date.now; Date.now = () => agora() + 60 * 60_000;   // a neura-api "dormiu"
  try {
    const r = await t.api('GET', '/planos/recursos');
    assert.equal(r.status, 200);
    assert.ok(r.data.planos.essencial.creditos.neurabot > 0);
    assert.deepEqual(r.data.produtos, ['neurabot', 'neurasheet', 'neurawave']);
    assert.equal(recebidos.length, 0);
  } finally { Date.now = agora; }
  // Com ela acordada por outro motivo, a tabela se atualiza sozinha
  resposta = () => ({ status: 200, corpo: { planos: { novo: {} }, produtos: [] } });
  marcarAcordada();
  await require('../../src/services/planosRecursos.service').conferir();
  assert.ok((await t.api('GET', '/planos/recursos')).data.planos.novo);
});
