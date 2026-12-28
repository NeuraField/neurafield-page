/**
 * Ponte /neuraflow → neura-api: login, compra, conta da NeuraField e repasse fiel (JSON, upload e arquivo).
 * A neura-api é simulada por um servidor local que devolve o que recebeu.
 */
const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const recebidos = [];
const falsa = http.createServer((req, res) => {
  const partes = [];
  req.on('data', (c) => partes.push(c));
  req.on('end', () => {
    const corpo = Buffer.concat(partes).toString();
    recebidos.push({ metodo: req.method, url: req.url, headers: req.headers, corpo });
    if (req.url === '/v1/bot/chave-errada') { res.writeHead(401); return res.end('{}'); }
    if (req.url === '/v1/sheet/cai-no-meio') { res.writeHead(200, { 'Content-Length': '1000' }); res.write('metade'); return setTimeout(() => res.destroy(), 50); }
    if (req.url === '/v1/neura/exportar') {   // em pedaços, como a neura-api de verdade
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.write('{"planilhas":['); return setTimeout(() => res.end('{"nome":"Vendas"}]}'), 150);
    }
    if (req.url.startsWith('/v1/sheet/relatorio')) {
      res.writeHead(200, { 'Content-Type': 'application/vnd.ms-excel', 'Content-Disposition': 'attachment; filename="r.xlsx"' });
      return res.end(Buffer.from([1, 2, 3]));
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, url: req.url }));
  });
});

let t;
before(async () => {
  await new Promise((r) => falsa.listen(0, r));
  process.env.NEURAFLOW_URL = `http://127.0.0.1:${falsa.address().port}`;
  process.env.NEURAFLOW_CHAVE_SERVICO = 'chave-teste';
  process.env.OWNER_EMAILS = 'dona@example.com';
  t = await require('../helpers/setup').iniciar();
});
after(async () => { await t.encerrar(); falsa.close(); });

/** Conta nova. Com `confirmado` o e-mail já vem confirmado (o teste grátis exige isso). */
async function conta(email, { confirmado = true } = {}) {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome: 'Teste', email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  if (confirmado) await t.db.query('UPDATE users SET email_verificado = true WHERE id = $1', [r.data.usuario.id]);
  return r.data;
}

test('produtos da NeuraFlow aparecem no catálogo', async () => {
  const r = await t.api('GET', '/produtos');
  const slugs = r.data.produtos.map((p) => p.slug);
  for (const s of ['neurabot', 'neurasheet', 'neurawave']) assert.ok(slugs.includes(s), s);
});

test('sem login: 401; sem compra: 403', async () => {
  assert.equal((await t.api('GET', '/neuraflow/bot/config')).status, 401);
  const { token } = await conta('cliente@example.com');
  const r = await t.api('GET', '/neuraflow/bot/config', { token });
  assert.equal(r.status, 403);
  assert.equal(recebidos.length, 0);
});

test('e-mail da NeuraField sem confirmar: entra na conta, mas sem os produtos', async () => {
  const { usuario } = await conta('Dona@Example.com', { confirmado: false });
  assert.equal(usuario.proprietario, false);
  assert.equal(usuario.temAcessoManager, false);
  assert.equal(usuario.confirmarParaLiberar, true, 'a tela sabe que falta confirmar');
});

test('conta da NeuraField tem plano máximo e todos os produtos, sem pagar', async () => {
  await t.db.query("UPDATE users SET email_verificado = true WHERE email = 'dona@example.com'");
  const { usuario } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  assert.equal(usuario.plano, 'core');
  assert.equal(usuario.proprietario, true);
  assert.equal(usuario.temAcessoManager, true);
  assert.deepEqual([...usuario.produtos].sort(), ['neurabot', 'neurasheet', 'neurawave']);
});

test('repassa JSON com a chave de serviço e o id do usuário', async () => {
  const r0 = await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } });
  const { token, usuario } = r0.data;
  const r = await t.api('PUT', '/neuraflow/bot/config?x=1', { token, body: { nome_negocio: 'Padaria' } });
  assert.equal(r.status, 200);
  const ultimo = recebidos.at(-1);
  assert.equal(ultimo.url, '/v1/bot/config?x=1');
  assert.equal(ultimo.metodo, 'PUT');
  assert.equal(ultimo.headers['x-nf-chave-servico'], 'chave-teste');
  assert.equal(ultimo.headers['x-nf-usuario'], usuario.id);
  assert.equal(ultimo.headers['x-nf-plano'], 'proprietario');   // base do limite de IA
  assert.equal(ultimo.headers['x-nf-produtos'], 'neurabot,neurasheet,neurawave');
  assert.deepEqual(JSON.parse(ultimo.corpo), { nome_negocio: 'Padaria' });
  assert.equal(ultimo.headers.authorization, undefined);   // o JWT do site não vai para a neura-api

  assert.equal((await t.api('GET', '/neuraflow/status', { token })).data.url, '/health');
  assert.equal((await t.api('GET', '/neuraflow/preferencias/neurasheet', { token })).data.url, '/v1/preferencias/neurasheet');
  assert.equal((await t.api('GET', '/neuraflow/qualquer', { token })).status, 404);
  assert.equal((await t.api('GET', '/neuraflow/preferencias/outro', { token })).status, 404);
});

/** fetch() limpa o '..' antes de mandar; http.request manda o caminho como está (igual ao curl --path-as-is). */
const cru = (caminho, token) => new Promise((resolve, reject) => {
  const u = new URL(t.url('/'));
  http.request({ host: u.hostname, port: u.port, path: caminho, method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }, (r) => { r.resume(); resolve(r.statusCode); })
    .on('error', reject).end('{}');
});

test("caminho com '..' (em qualquer forma) nunca chega na neura-api", async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  recebidos.length = 0;
  for (const c of ['/neuraflow/sheet/../admin/contas', '/neuraflow/sheet/%2e%2e/admin/contas', '/neuraflow/sheet/.%2E/admin/contas',
    '/neuraflow/sheet\\..\\admin/contas', '/neuraflow/sheet/..\\admin/contas', '/neuraflow/sheet/%5c..%5cadmin/contas',
    '/neuraflow/sheet/..%2fadmin/contas', '/neuraflow/sheet/./../bot/config', '/neuraflow/bot/x/../../admin/consumo',
    // Apagar e exportar tudo só pelo site, que pede a senha
    '/neuraflow/neura/conta', '/neuraflow/neura/cont%61', '/neuraflow/neura/CONTA/', '/neuraflow/neura/exportar', '/neuraflow/n%65ura/conta']) {
    assert.equal(await cru(c, token), 404, c);
  }
  assert.equal(recebidos.length, 0);
  assert.equal(await cru('/neuraflow/bot/conversas/whatsapp%3A5511999', token), 200, 'id de conversa com caractere codificado continua valendo');
});

test('chave de serviço errada entre os servidores não desloga o cliente (502, não 401)', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  assert.equal((await t.api('GET', '/neuraflow/bot/chave-errada', { token })).status, 502);
});

test('repassa upload (multipart) e devolve o arquivo do relatório', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  const form = new FormData();
  form.append('arquivo', new Blob(['a,b\n1,2\n']), 'vendas.csv');
  form.append('usar_ia', 'true');
  const r = await fetch(t.url('/neuraflow/sheet/relatorio'), {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form,
  });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-disposition'), 'attachment; filename="r.xlsx"');
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [1, 2, 3]);
  const ultimo = recebidos.at(-1);
  assert.match(ultimo.headers['content-type'], /^multipart\/form-data; boundary=/);
  assert.match(ultimo.corpo, /filename="vendas.csv"/);
  assert.match(ultimo.corpo, /1,2/);
});

test('planilha grande salva pelo editor passa inteira; acima de 10 MB é recusada; outras rotas seguem com 1 MB', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  const corpo = (mb) => ({ colunas: ['a'], linhas: Array.from({ length: mb }, () => ['x'.repeat(1024 * 1024)]), versao: 3 });
  let r = await t.api('PUT', '/neuraflow/sheet/planilhas/abc', { token, body: corpo(3) });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(JSON.parse(recebidos.at(-1).corpo), corpo(3));
  assert.match(recebidos.at(-1).headers['content-type'], /^application\/json/);
  assert.equal((await t.api('PUT', '/neuraflow/sheet/planilhas/abc', { body: corpo(1) })).status, 401, 'sem login não chega nos produtos');

  recebidos.length = 0;
  r = await t.api('PUT', '/neuraflow/sheet/planilhas/abc', { token, body: corpo(12) });
  assert.equal(r.status, 413);
  assert.match(r.data.erro, /10 MB/);
  r = await t.api('PUT', '/neuraflow/bot/config', { token, body: corpo(2) });
  assert.equal(r.status, 413);
  assert.match(r.data.erro, /grande demais/);
  assert.equal(recebidos.length, 0);
});

// ─── Teste grátis do Core ───────────────────────────────────

test('teste grátis: Core por 7 dias, uma vez por conta, e a neura-api recebe o plano "teste"', async () => {
  const { token } = await conta('testadora@example.com');
  let r = await t.api('POST', '/usuarios/teste-gratis', { token });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const u = r.data.usuario;
  assert.equal(u.nivel, 'core');
  assert.equal(u.temAcessoManager, true);
  assert.deepEqual([...u.produtos].sort(), ['neurabot', 'neurasheet', 'neurawave']);
  const dias = (new Date(u.teste.expiraEm) - Date.now()) / 86_400_000;
  assert.ok(dias > 6.9 && dias <= 7, `dias = ${dias}`);

  recebidos.length = 0;
  assert.equal((await t.api('GET', '/neuraflow/bot/config', { token })).status, 200);
  assert.equal(recebidos[0].headers['x-nf-plano'], 'teste');

  r = await t.api('POST', '/usuarios/teste-gratis', { token });
  assert.equal(r.status, 409);
  assert.match(r.data.erro, /já usou/);
});

test('teste acabado: perde o acesso e a neura-api não recebe mais o plano vencido', async () => {
  const { token, usuario } = await conta('acabou@example.com');
  await t.api('POST', '/usuarios/teste-gratis', { token });
  await t.db.query("UPDATE users SET plano_expira_em = now() - interval '1 minute' WHERE id = $1", [usuario.id]);
  const r = await t.api('GET', '/usuarios/perfil', { token });
  assert.equal(r.data.usuario.teste, null);
  assert.equal(r.data.usuario.testeUsado, true);
  assert.equal(r.data.usuario.temAcessoManager, false);
  assert.equal((await t.api('POST', '/usuarios/teste-gratis', { token })).status, 409);
});

test('teste grátis exige e-mail confirmado', async () => {
  const { token } = await conta('semconfirmar@example.com', { confirmado: false });
  const r = await t.api('POST', '/usuarios/teste-gratis', { token });
  assert.equal(r.status, 403);
  assert.match(r.data.erro, /Confirme seu e-mail/);
});

test('quem já pagou ou é da NF não começa teste', async () => {
  const dona = await conta('dona2@example.com');
  process.env.OWNER_EMAILS = 'dona@example.com,dona2@example.com';
  require('../../src/config/env').OWNER_EMAILS.push('dona2@example.com');
  assert.equal((await t.api('POST', '/usuarios/teste-gratis', { token: dona.token })).status, 409);

  const cliente = await conta('pagou@example.com');
  await t.db.query("INSERT INTO orders (user_id, total_centavos, status) VALUES ($1, 2990, 'pago')", [cliente.usuario.id]);
  const r = await t.api('POST', '/usuarios/teste-gratis', { token: cliente.token });
  assert.equal(r.status, 409);
  assert.match(r.data.erro, /ainda não é cliente/);
});

test('envio sem tamanho declarado também para nos 10 MB, com a mensagem certa', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  const enviar = (mb) => {
    let falta = mb;
    const corpo = new ReadableStream({ pull(c) { if (falta <= 0) return c.close(); falta -= 1; c.enqueue(new Uint8Array(1024 * 1024)); } });
    return fetch(t.url('/neuraflow/sheet/relatorio'), { method: 'POST', duplex: 'half', body: corpo,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data; boundary=x' } });
  };
  assert.equal((await enviar(3)).status, 200);
  const r = await enviar(14);
  assert.equal(r.status, 413);
  assert.match((await r.json()).erro, /10 MB/);
});

test('arquivo que para no meio não parece inteiro', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  await assert.rejects(async () => {
    const r = await fetch(t.url('/neuraflow/sheet/cai-no-meio'), { headers: { Authorization: `Bearer ${token}` } });
    await r.text();
  });
});

test('baixar meus dados: junta o site e os produtos num arquivo só, um pedido por vez', async () => {
  const { token } = (await t.api('POST', '/auth/login', { body: { email: 'dona@example.com', senha: 'senhaForte123' } })).data;
  const baixar = () => fetch(t.url('/seguranca/exportar-dados'), { headers: { Authorization: `Bearer ${token}` } });
  const [a, b] = await Promise.all([baixar(), baixar()]);
  assert.deepEqual([a.status, b.status].sort(), [200, 429]);
  const ok = a.status === 200 ? a : b;
  assert.doesNotMatch(ok.headers.get('content-disposition'), /sem-produtos/);
  const dados = await ok.json();
  assert.equal(dados.conta.email, 'dona@example.com');
  assert.deepEqual(dados.neuraflow, { planilhas: [{ nome: 'Vendas' }] });
  const depois = await baixar();
  assert.equal(depois.status, 200, 'acabou o primeiro, pode pedir outro');
  await depois.text();
});
