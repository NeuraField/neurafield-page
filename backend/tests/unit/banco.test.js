/**
 * Banco fora do ar: porta fechada, servidor que aceita e nunca responde, e queda no meio da transação.
 * O driver do `pg` é o de verdade; o "PostgreSQL" é um servidor TCP local.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'segredo-de-teste';
const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const env = require('../../src/config/env');
const db = require('../../src/db');
const estado = require('../../src/db/estado');
const { prepararBanco } = require('../../src/db/inicio');

const ouvir = (servidor) => new Promise((r) => { servidor.listen(0, '127.0.0.1', () => r(servidor.address().port)); });

/** Mensagem do protocolo do PostgreSQL: tipo + tamanho + corpo. */
function msg(tipo, corpo) {
  const b = Buffer.alloc(5);
  b.write(tipo, 0); b.writeInt32BE(corpo.length + 4, 1);
  return Buffer.concat([b, corpo]);
}
const PRONTO = msg('Z', Buffer.from('I'));

/** PostgreSQL de mentira: aceita o login e chama `aoConsultar(sql, socket)` para cada comando. */
function falsoPostgres(aoConsultar) {
  return net.createServer((s) => {
    let entrou = false;
    s.on('error', () => {});
    s.on('data', (d) => {
      if (!entrou) { entrou = true; s.write(Buffer.concat([msg('R', Buffer.alloc(4)), PRONTO])); return; }
      if (d[0] === 0x51) aoConsultar(d.subarray(5, d.length - 1).toString(), s);
    });
  });
}
const responderOk = (s, tag) => s.write(Buffer.concat([msg('C', Buffer.from(`${tag}\0`)), PRONTO]));

test('conexão derrubada no meio da transação vira erro, sem derrubar o processo, e o pool se recupera', async () => {
  let conexoes = 0;
  const servidor = falsoPostgres((sql, s) => {
    if (sql === 'BEGIN' || sql === 'COMMIT') return responderOk(s, sql);
    if (sql.includes('derruba')) return s.destroy();
    return responderOk(s, 'SELECT 0');
  });
  servidor.on('connection', () => { conexoes += 1; });
  env.DATABASE_URL = `postgres://u:s@127.0.0.1:${await ouvir(servidor)}/x`;
  try {
    await assert.rejects(db.transaction((tx) => tx.query('SELECT derruba')), (err) => db.erroDeConexao(err));
    assert.ok(estado.foraDesde, 'a queda fica anotada');
    await db.transaction((tx) => tx.query('SELECT 1'));
    assert.equal(conexoes, 2, 'a conexão ruim foi descartada e outra foi aberta');
    assert.equal(estado.foraDesde, null);
  } finally {
    await db.close();
    servidor.close();
  }
});

test('só erro de conexão tenta de novo; erro de SQL na migration sobe na hora', async () => {
  let n = 0;
  await prepararBanco({ esperas: [1], migrar: async () => {
    n += 1;
    if (n < 3) throw Object.assign(new Error('cota do mês esgotada'), { code: '53000' });
  } });
  assert.equal(n, 3);
  await assert.rejects(prepararBanco({ esperas: [1], migrar: async () => {
    throw Object.assign(new Error('syntax error'), { code: '42601' });
  } }), /syntax error/);
});

test('banco fora há mais de 10 minutos: avisa uma vez só', () => {
  Object.assign(estado, { foraDesde: null, avisadoEm: 0 });
  const agora = Date.now();
  const err = new Error('x');
  assert.equal(estado.registrarFalha(err, agora), false);
  assert.equal(estado.registrarFalha(err, agora + 5 * 60_000), false);
  assert.equal(estado.registrarFalha(err, agora + 11 * 60_000), true);
  assert.equal(estado.registrarFalha(err, agora + 30 * 60_000), false, 'não repete o e-mail');
  estado.registrarSucesso();
});

/** Sobe o server.js de verdade num processo separado, com o banco apontando para `porta`. */
async function subirApi(portaBanco) {
  const livre = net.createServer();
  const porta = await ouvir(livre);
  await new Promise((r) => { livre.close(r); });
  const filho = spawn(process.execPath, [path.join(__dirname, '../../src/server.js')], {
    env: { ...process.env, NODE_ENV: 'development', PORT: String(porta), TAREFAS: 'false', RESEND_API_KEY: '', ADMIN_EMAILS: '',
      DATABASE_URL: `postgres://u:s@127.0.0.1:${portaBanco}/x` },
    stdio: 'ignore',
  });
  const pedir = async (caminho) => {
    const r = await fetch(`http://127.0.0.1:${porta}${caminho}`, { signal: AbortSignal.timeout(3_000) });
    return { status: r.status, espera: r.headers.get('retry-after'), corpo: await r.json() };
  };
  for (let i = 0; ; i += 1) {
    try { await pedir('/health'); break; } catch (err) {
      if (i > 60) throw err;
      await new Promise((r) => { setTimeout(r, 100); });
    }
  }
  return { filho, pedir };
}

test('banco com a porta fechada: a API abre, /health dá 200 e as rotas respondem 503 com Retry-After', async () => {
  const fechada = net.createServer();
  const porta = await ouvir(fechada);
  await new Promise((r) => { fechada.close(r); });
  const { filho, pedir } = await subirApi(porta);
  try {
    let h = await pedir('/health');
    for (let i = 0; h.status !== 200 && i < 30; i += 1) { await new Promise((r) => { setTimeout(r, 100); }); h = await pedir('/health'); }
    assert.equal(h.status, 200);
    assert.equal(h.corpo.status, 'sem_banco');
    const r = await pedir('/planos');
    assert.equal(r.status, 503);
    assert.equal(r.espera, '30');
    assert.match(r.corpo.erro, /Tente de novo/);
    assert.equal(filho.exitCode, null, 'o processo continua no ar tentando');
  } finally { filho.kill('SIGKILL'); }
});

test('banco que aceita e nunca responde: a porta abre e /health responde 503 enquanto a 1ª tentativa roda', async () => {
  const mudo = net.createServer((s) => { s.on('error', () => {}); });
  const { filho, pedir } = await subirApi(await ouvir(mudo));
  try {
    const h = await pedir('/health');
    assert.equal(h.status, 503);
    assert.equal(h.corpo.status, 'iniciando');
    assert.equal((await pedir('/planos')).status, 503);
  } finally { filho.kill('SIGKILL'); mudo.close(); }
});
