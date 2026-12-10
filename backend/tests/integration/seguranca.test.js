/**
 * Segurança da conta (2FA, códigos de recuperação, sessões, exportação, backups), suporte e painel da NF.
 * A neura-api não está rodando nos testes: exportação, suporte e painel precisam funcionar mesmo assim.
 */
process.env.NEURAFLOW_URL = 'http://127.0.0.1:9';   // porta fechada: neura-api "fora do ar"
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const totp = require('../../src/services/totp.service');

let t;
before(async () => { t = await require('../helpers/setup').iniciar(); });
after(async () => { await t.encerrar(); });

async function conta(email, nome = 'Cliente') {
  const r = await t.api('POST', '/auth/cadastro', { body: { aceiteTermos: true, nome, email, senha: 'senhaForte123' } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.token;
}
const agora = (segredo, desloca = 0) => totp.codigo(segredo, Math.floor(Date.now() / 30000) + desloca);

test('TOTP confere com o vetor oficial da RFC 6238', () => {
  // segredo "12345678901234567890" em base32, T = 59 s → 94287082 (8 dígitos) → 287082
  assert.equal(totp.codigo('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1), '287082');
});

test('2FA: ligar, entrar em duas etapas, código não reutilizável e código de recuperação', async () => {
  const token = await conta('dois@example.com');
  const ini = await t.api('POST', '/seguranca/2fa/iniciar', { token });
  assert.equal(ini.status, 200);
  assert.match(ini.data.url, /^otpauth:\/\/totp\//);
  const segredo = ini.data.segredo;

  assert.equal((await t.api('POST', '/seguranca/2fa/confirmar', { token, body: { codigo: '000000' } })).status, 422);
  const ok = await t.api('POST', '/seguranca/2fa/confirmar', { token, body: { codigo: agora(segredo, -1) } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.codigos.length, 10);
  const { rows } = await t.db.query("SELECT two_factor_secret FROM users WHERE email = 'dois@example.com'");
  assert.ok(!rows[0].two_factor_secret.includes(segredo), 'o segredo do 2FA fica cifrado no banco');

  // A senha sozinha não abre a conta
  const login = await t.api('POST', '/auth/login', { body: { email: 'dois@example.com', senha: 'senhaForte123' } });
  assert.equal(login.data.precisa2fa, true);
  assert.equal(login.data.token, undefined);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: login.data.etapa })).status, 401);

  const etapa = login.data.etapa;
  assert.equal((await t.api('POST', '/auth/login/2fa', { body: { etapa, codigo: '123456' } })).status, 401);
  const entrou = await t.api('POST', '/auth/login/2fa', { body: { etapa, codigo: agora(segredo) } });
  assert.equal(entrou.status, 200);
  assert.ok(entrou.data.token);
  // O mesmo código não vale duas vezes
  assert.equal((await t.api('POST', '/auth/login/2fa', { body: { etapa, codigo: agora(segredo) } })).status, 401);

  // Código de recuperação: vale uma vez
  const rec = ok.data.codigos[0];
  assert.equal((await t.api('POST', '/auth/login/2fa', { body: { etapa, codigo: rec.toLowerCase() } })).status, 200);
  assert.equal((await t.api('POST', '/auth/login/2fa', { body: { etapa, codigo: rec } })).status, 401);
  const resumo = await t.api('GET', '/seguranca', { token: entrou.data.token });
  assert.equal(resumo.data.codigosRestantes, 9);
  assert.ok(resumo.data.eventos.some((e) => e.tipo === 'login_codigo_recuperacao'));

  // Desligar exige senha e código
  const novoToken = entrou.data.token;
  assert.equal((await t.api('POST', '/seguranca/2fa/desligar', { token: novoToken,
    body: { senha: 'errada', codigo: ok.data.codigos[1] } })).status, 401);
  assert.equal((await t.api('POST', '/seguranca/2fa/desligar', { token: novoToken,
    body: { senha: 'senhaForte123', codigo: ok.data.codigos[1] } })).status, 200);
});

test('sair de todos os dispositivos invalida os tokens antigos', async () => {
  const antigo = await conta('sessoes@example.com');
  const outro = (await t.api('POST', '/auth/login', { body: { email: 'sessoes@example.com', senha: 'senhaForte123' } })).data.token;
  const r = await t.api('POST', '/seguranca/sessoes/sair-de-todos', { token: antigo });
  assert.equal(r.status, 200);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: antigo })).status, 401);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: outro })).status, 401);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: r.data.token })).status, 200);
});

test('passkey: pedir opções devolve desafio de uso único', async () => {
  const token = await conta('chave@example.com');
  const r = await t.api('POST', '/seguranca/passkeys/opcoes', { token });
  assert.equal(r.status, 200);
  assert.ok(r.data.desafioId && r.data.opcoes.challenge);
  assert.equal(r.data.opcoes.rp.id, 'localhost');
  // Resposta forjada é recusada
  const falsa = await t.api('POST', '/seguranca/passkeys', { token,
    body: { desafioId: r.data.desafioId, resposta: { id: 'abc', rawId: 'abc', type: 'public-key', response: {} } } });
  assert.equal(falsa.status, 400);
  // e o desafio já foi gasto
  const de_novo = await t.api('POST', '/seguranca/passkeys', { token,
    body: { desafioId: r.data.desafioId, resposta: { id: 'abc' } } });
  assert.equal(de_novo.status, 400);
  const login = await t.api('POST', '/auth/passkey/opcoes');
  assert.equal(login.status, 200);
  assert.equal((await t.api('POST', '/auth/passkey', { body: { desafioId: login.data.desafioId,
    resposta: { id: 'nao-existe' } } })).status, 401);
});

test('exportar dados e backups (mesmo com a NeuraFlow fora do ar)', async () => {
  const token = await conta('backup@example.com');
  const exp = await t.api('GET', '/seguranca/exportar-dados', { token });
  assert.equal(exp.status, 200);
  assert.equal(exp.data.formato, 'neurafield-exportacao-v1');
  assert.equal(exp.data.conta.email, 'backup@example.com');
  assert.ok(!JSON.stringify(exp.data).includes('senha_hash'));

  const b = await t.api('POST', '/seguranca/backups', { token });
  assert.equal(b.status, 201);
  const lista = await t.api('GET', '/seguranca/backups', { token });
  assert.equal(lista.data.itens.length, 1);
  const outro = await conta('intruso@example.com');
  assert.equal((await t.api('GET', `/seguranca/backups/${b.data.id}`, { token: outro })).status, 404);
  assert.equal((await t.api('GET', `/seguranca/backups/${b.data.id}`, { token })).data.conta.email, 'backup@example.com');
});

test('troca de senha pode desconectar os outros aparelhos', async () => {
  const token = await conta('troca@example.com');
  const r = await t.api('PUT', '/usuarios/senha', { token, body: { atual: 'senhaForte123', nova: 'outraSenha456', sairDosOutros: true } });
  assert.equal(r.status, 200);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).status, 401);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: r.data.token })).status, 200);
});

test('suporte: sem o NeuraBot responde pelo FAQ e abre chamado quando pedem uma pessoa', async () => {
  const conversaId = 'conversa-teste-1';
  const r = await t.api('POST', '/suporte/mensagem', { body: { mensagem: 'Vocês aceitam Pix?', conversaId } });
  assert.equal(r.status, 200);
  assert.match(r.data.resposta, /Pix/);
  assert.equal(r.data.transferido, false);
  const h = await t.api('POST', '/suporte/mensagem', { body: { mensagem: 'quero falar com uma pessoa', conversaId,
    email: 'Visitante@Example.com' } });
  assert.equal(h.data.transferido, true);
  const { rows } = await t.db.query('SELECT email, status FROM support_tickets WHERE conversa_id = $1', [conversaId]);
  assert.deepEqual(rows[0], { email: 'visitante@example.com', status: 'aberto' });
  const c = await t.api('POST', '/suporte/chamado', { body: { conversaId: 'outra-conversa-2', email: 'a@example.com',
    mensagem: 'Fui cobrado duas vezes' } });
  assert.equal(c.status, 201);
});

test('painel da NF: só administrador; mostra clientes, receita e despesas', async () => {
  const comum = await conta('comum@example.com');
  assert.equal((await t.api('GET', '/nf-painel', { token: comum })).status, 403);
  const admin = await conta('chefe@example.com', 'Chefe');

  const d = await t.api('POST', '/nf-painel/despesas', { token: admin,
    body: { descricao: 'Servidor', categoria: 'infraestrutura', valor: 5000, mes: new Date().toISOString().slice(0, 7), recorrente: true } });
  assert.equal(d.status, 201);
  assert.equal((await t.api('POST', '/nf-painel/despesas', { token: admin,
    body: { descricao: 'x', categoria: 'nada', valor: 1, mes: '2026-01' } })).status, 400);

  const p = await t.api('GET', '/nf-painel?meses=3', { token: admin });
  assert.equal(p.status, 200);
  assert.equal(p.data.serie.length, 3);
  assert.equal(p.data.serie.at(-1).despesas, 5000);
  assert.ok(p.data.clientes.total >= 2);
  assert.ok(p.data.ia.indisponivel, 'neura-api fora do ar aparece como aviso, sem derrubar o painel');
  assert.ok(p.data.suporte.aberto >= 1);
  const s = await t.api('GET', '/nf-painel/suporte', { token: admin });
  assert.equal((await t.api('PATCH', `/nf-painel/suporte/${s.data[0].id}`, { token: admin, body: { status: 'fechado' } })).status, 200);
});
