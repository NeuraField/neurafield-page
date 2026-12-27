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
  assert.equal((await t.api('POST', '/seguranca/2fa/iniciar', { token })).status, 400, 'pede a senha');
  assert.equal((await t.api('POST', '/seguranca/2fa/iniciar', { token, body: { senha: 'errada' } })).status, 422);
  const ini = await t.api('POST', '/seguranca/2fa/iniciar', { token, body: { senha: 'senhaForte123' } });
  assert.equal(ini.status, 200);
  assert.match(ini.data.url, /^otpauth:\/\/totp\//);
  const segredo = ini.data.segredo;

  assert.equal((await t.api('POST', '/seguranca/2fa/confirmar', { token, body: { codigo: '000000' } })).status, 422);
  const ok = await t.api('POST', '/seguranca/2fa/confirmar', { token, body: { codigo: agora(segredo, -1) } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.codigos.length, 10);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).status, 401, 'quem entrou só com a senha sai');
  assert.equal((await t.api('GET', '/usuarios/perfil', { token: ok.data.token })).status, 200);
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
    body: { senha: 'errada', codigo: ok.data.codigos[1] } })).status, 422);
  // Com o 2FA ligado, criar passkey pede também o código (a passkey entra sem ele)
  const semCodigo = await t.api('POST', '/seguranca/passkeys/opcoes', { token: novoToken, body: { senha: 'senhaForte123' } });
  assert.equal(semCodigo.status, 422);
  assert.equal(semCodigo.data.campo, 'codigo');
  assert.equal((await t.api('POST', '/seguranca/passkeys/opcoes', { token: novoToken,
    body: { senha: 'senhaForte123', codigo: ok.data.codigos[2] } })).status, 200);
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
  assert.equal((await t.api('POST', '/seguranca/passkeys/opcoes', { token, body: { senha: 'errada' } })).status, 422);
  const r = await t.api('POST', '/seguranca/passkeys/opcoes', { token, body: { senha: 'senhaForte123' } });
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

test('backup automático igual ao último não vira outra cópia; quando algo muda, vira', async () => {
  const token = await conta('igual@example.com');
  const seg = require('../../src/services/seguranca.service');
  const users = require('../../src/repositories/users.repo');
  const { rows: [{ id }] } = await t.db.query("SELECT id FROM users WHERE email = 'igual@example.com'");
  const a = await seg.criarBackup(await users.findById(id), 'automatico');
  await t.db.query("UPDATE user_backups SET created_at = now() - interval '1 day' WHERE id = $1", [a.id]);
  const b = await seg.criarBackup(await users.findById(id), 'automatico');
  assert.equal(b.id, a.id);
  assert.ok(Date.now() - new Date(b.created_at) < 60_000, 'a data é a de hoje');
  await t.db.query("UPDATE users SET nome = 'Outro Nome' WHERE id = $1", [id]);
  assert.notEqual((await seg.criarBackup(await users.findById(id), 'automatico')).id, a.id);
  assert.equal((await t.api('GET', '/seguranca/backups', { token })).data.itens.length, 2);
});

test('backup com os produtos fora do ar: manual fica marcado como parcial; automático não grava nem apaga o completo', async () => {
  const token = await conta('parcial@example.com');
  const { rows: [u] } = await t.db.query("UPDATE users SET plano = 'essencial', plano_expira_em = now() + interval '9 days' WHERE email = 'parcial@example.com' RETURNING id");
  await t.db.query(`INSERT INTO user_backups (user_id, origem, dados, tamanho, created_at) VALUES
    ($1, 'automatico', '{"velho":1}', 1, now() - interval '20 days'), ($1, 'automatico', '{"completo":1}', 1, now() - interval '10 days')`, [u.id]);

  const b = await t.api('POST', '/seguranca/backups', { token });
  assert.equal(b.status, 201);
  assert.equal(b.data.parcial, true);
  const { itens } = (await t.api('GET', '/seguranca/backups', { token })).data;
  assert.deepEqual(itens.map((i) => i.parcial), [true, false], 'o vencido mais velho saiu; o último completo ficou');

  await assert.rejects(require('../../src/services/seguranca.service').criarBackup(
    await require('../../src/repositories/users.repo').findById(u.id), 'automatico'), (e) => e.status === 503);
  assert.equal((await t.api('GET', '/seguranca/backups', { token })).data.itens.length, 2);
  // O arquivo baixado também diz que faltou uma parte
  const r = await fetch(t.url('/seguranca/exportar-dados'), { headers: { Authorization: `Bearer ${token}` } });
  assert.match(r.headers.get('content-disposition'), /sem-produtos\.json/);
});

test('redefinir a senha: tira as passkeys, invalida os outros links e encerra as sessões', async () => {
  const token = await conta('recupera@example.com');
  const { rows: [u] } = await t.db.query("SELECT id FROM users WHERE email = 'recupera@example.com'");
  await t.db.query("INSERT INTO passkeys (user_id, credential_id, public_key) VALUES ($1, 'cred-invasor', 'x')", [u.id]);
  const link = async (tok) => t.db.query(
    "INSERT INTO password_resets (user_id, token_hash, expira_em, created_at) VALUES ($1, $2, now() + interval '1 hour', now() - interval '2 hours')",
    [u.id, require('crypto').createHash('sha256').update(tok).digest('hex')]);
  await link('a'.repeat(64)); await link('b'.repeat(64));

  const r = await t.api('POST', '/auth/redefinir-senha', { body: { token: 'a'.repeat(64), senha: 'senhaNova789' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(r.data.mensagem, /passkeys/);
  assert.equal((await t.db.query('SELECT 1 FROM passkeys WHERE user_id = $1', [u.id])).rowCount, 0);
  assert.equal((await t.api('GET', '/usuarios/perfil', { token })).status, 401);
  assert.equal((await t.api('POST', '/auth/redefinir-senha', { body: { token: 'b'.repeat(64), senha: 'outraDeNovo1' } })).status, 400);
});

test('pedir "esqueci a senha" várias vezes: um link por minuto, com a mesma resposta', async () => {
  await conta('insistente@example.com');
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await t.api('POST', '/auth/recuperar-senha', { body: { email: 'insistente@example.com' } })).status, 200);
  }
  const { rows } = await t.db.query("SELECT 1 FROM password_resets r JOIN users u ON u.id = r.user_id WHERE u.email = 'insistente@example.com'");
  assert.equal(rows.length, 1);
});

test('limite de tentativas por conta: segura quem troca de IP, mas não tranca o aparelho conhecido do dono', async () => {
  const token = await conta('alvo@example.com');
  assert.ok(token);
  const tentativas = require('../../src/services/tentativas.service');
  const entrar = (senha, email = 'alvo@example.com') => t.api('POST', '/auth/login', { body: { email, senha } });
  // 30 erros vindos de fora: o IP do teste nunca entrou nesta conta, então também é barrado
  const errar = async (email) => { for (let i = 0; i < 30; i += 1) await tentativas.registrar(tentativas.chaveDoEmail(email), `10.0.0.${i}`); };
  await errar('alvo@example.com');
  assert.equal((await entrar('senhaForte123')).status, 429);
  // Conta que não existe se comporta igual: o bloqueio não revela quem tem conta
  await errar('fantasma@example.com');
  assert.equal((await entrar('qualquer1', 'fantasma@example.com')).status, 429);
  // Aparelho que já entrou na conta continua entrando
  await t.db.query("UPDATE tentativas_acesso SET created_at = now() - interval '16 minutes'");
  assert.equal((await entrar('senhaForte123')).status, 200, 'o bloqueio acaba sozinho');
  await errar('alvo@example.com');
  assert.equal((await entrar('senhaForte123')).status, 200);
  // ...mas os próprios erros dele contam
  for (let i = 0; i < 10; i += 1) assert.equal((await entrar('errada123')).status, 401);
  assert.equal((await entrar('senhaForte123')).status, 429);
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
  assert.match(r.data.resposta, /Com Pix, boleto ou cartão/);
  assert.equal(r.data.transferido, false);
  const cancelar = await t.api('POST', '/suporte/mensagem', { body: { mensagem: 'como cancelo meu plano?', conversaId: 'conversa-cancelar' } });
  assert.match(cancelar.data.resposta, /Cancelar assinatura/);
  assert.equal(cancelar.data.transferido, false);
  // Sem e-mail não abre chamado: a tela pede o contato primeiro
  const sem = await t.api('POST', '/suporte/mensagem', { body: { mensagem: 'quero falar com uma pessoa', conversaId } });
  assert.equal(sem.data.precisaEmail, true);
  assert.equal(sem.data.transferido, false);
  assert.equal((await t.db.query('SELECT 1 FROM support_tickets')).rowCount, 0);
  const h = await t.api('POST', '/suporte/mensagem', { body: { mensagem: 'quero falar com uma pessoa', conversaId,
    email: 'Visitante@Example.com' } });
  assert.equal(h.data.transferido, true);
  const { rows } = await t.db.query('SELECT email, status FROM support_tickets WHERE conversa_id = $1', [conversaId]);
  assert.deepEqual(rows[0], { email: 'visitante@example.com', status: 'aberto' });
  const c = await t.api('POST', '/suporte/chamado', { body: { conversaId: 'outra-conversa-2', email: 'a@example.com',
    mensagem: 'Fui cobrado duas vezes' } });
  assert.equal(c.status, 201);
});

test('suporte: a equipe é avisada no chamado novo e na reabertura, não a cada mensagem', async () => {
  const email = require('../../src/services/email.service');
  const original = email.enviarChamadoSuporte;
  const avisos = [];
  email.enviarChamadoSuporte = async (para, c) => { avisos.push(c); return true; };
  try {
    const abrir = (mensagem) => t.api('POST', '/suporte/chamado', { body: { conversaId: 'conversa-avisos-1', email: 'v@example.com', mensagem } });
    await abrir('primeira dúvida'); await abrir('mais um detalhe');
    assert.equal(avisos.length, 1);
    await t.db.query("UPDATE support_tickets SET status = 'fechado' WHERE conversa_id = 'conversa-avisos-1'");
    await abrir('voltou o problema');
    assert.equal(avisos.length, 2);
    assert.equal(avisos[1].email, 'v@example.com');
  } finally { email.enviarChamadoSuporte = original; }
});

test('painel: lista de clientes com busca, filtro e quem está em teste primeiro', async () => {
  await conta('zeca@example.com', 'Zeca Teste');
  await t.db.query("UPDATE users SET plano = 'teste', plano_expira_em = now() + interval '3 days', teste_usado_em = now() WHERE email = 'zeca@example.com'");
  const comum = (await t.api('POST', '/auth/login', { body: { email: 'zeca@example.com', senha: 'senhaForte123' } })).data.token;
  assert.equal((await t.api('GET', '/nf-painel/clientes', { token: comum })).status, 403);
  await conta('chefe@example.com', 'Chefe');
  await t.confirmarEmail('chefe@example.com');
  const token = (await t.api('POST', '/auth/login', { body: { email: 'chefe@example.com', senha: 'senhaForte123' } })).data.token;
  const todos = await t.api('GET', '/nf-painel/clientes', { token });
  assert.equal(todos.status, 200, JSON.stringify(todos.data));
  assert.equal(todos.data.itens[0].email, 'zeca@example.com');
  assert.ok(todos.data.itens[0].testeTerminaEm);
  assert.equal(todos.data.itens[0].senha_hash, undefined);
  assert.equal((await t.api('GET', '/nf-painel/clientes?busca=ZECA', { token })).data.total, 1);
  assert.equal((await t.api('GET', '/nf-painel/clientes?busca=%25', { token })).data.total, 0, 'a busca é texto, não curinga');
  assert.equal((await t.api('GET', '/nf-painel/clientes?filtro=teste', { token })).data.total, 1);
  assert.equal((await t.api('GET', '/nf-painel/clientes?filtro=inventado', { token })).status, 400);
});

test('link de indicação: guarda quem trouxe o cliente, e um valor estranho não impede o cadastro', async () => {
  const cadastrar = (email, origem) => t.api('POST', '/auth/cadastro',
    { body: { nome: 'Indicado', email, senha: 'senhaForte123', aceiteTermos: true, origem } });
  assert.equal((await cadastrar('ind1@example.com', 'Bia')).status, 201);
  const estranho = await cadastrar('ind2@example.com', '<script>');
  assert.equal(estranho.status, 201);
  assert.equal(estranho.data.usuario.origem, undefined, 'quem indicou não vai para o navegador do cliente');
  const token = (await t.api('POST', '/auth/login', { body: { email: 'chefe@example.com', senha: 'senhaForte123' } })).data.token;
  const { data } = await t.api('GET', '/nf-painel/clientes?busca=bia', { token });
  assert.deepEqual(data.itens.map((c) => [c.email, c.origem]), [['ind1@example.com', 'bia']]);
});

test('painel da NF: só administrador; mostra clientes, receita e despesas', async () => {
  const comum = await conta('comum@example.com');
  assert.equal((await t.api('GET', '/nf-painel', { token: comum })).status, 403);
  const admin = (await t.api('POST', '/auth/login', { body: { email: 'chefe@example.com', senha: 'senhaForte123' } })).data.token;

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
