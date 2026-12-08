/**
 * Segurança da conta: verificação em duas etapas (TOTP), códigos de recuperação, passkeys,
 * registro de eventos, sair de todos os dispositivos, exportação de dados e backups.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const webauthn = require('@simplewebauthn/server');
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const totp = require('./totp.service');
const cifra = require('../utils/cifra');
const neuraflow = require('./neuraflow.service');
const AppError = require('../utils/AppError');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const RP_NOME = 'NeuraField';
const BACKUP_DIAS = { essencial: 7, core: 30, profissional: 30, empresarial: 30 };

// ─── Eventos ────────────────────────────────────────────────
exports.registrar = (userId, tipo, req) => db.query(
  'INSERT INTO security_events (user_id, tipo, ip, agente) VALUES ($1, $2, $3, $4)',
  [userId, tipo, req?.ip?.slice(0, 64) || null, String(req?.headers?.['user-agent'] || '').slice(0, 200) || null],
).catch(() => {});

async function confereSenha(userId, senha) {
  const hash = await users.findSenhaHash(userId);
  if (!senha || !(await bcrypt.compare(senha, hash))) throw new AppError('Senha incorreta.', 401);
}
exports.confereSenha = confereSenha;

// ─── 2FA ────────────────────────────────────────────────────
exports.iniciar2fa = async (user) => {
  if (user.two_factor_ativo) throw new AppError('A verificação em duas etapas já está ligada.', 409);
  const segredo = totp.novoSegredo();
  await db.query('UPDATE users SET two_factor_secret = $2 WHERE id = $1', [user.id, cifra.cifrar(segredo)]);
  return { segredo, url: totp.urlApp(segredo, user.email) };
};

async function segredoDe(userId) {
  const { rows } = await db.query('SELECT two_factor_secret, preferencias FROM users WHERE id = $1', [userId]);
  if (!rows[0]?.two_factor_secret) return null;
  return cifra.decifrar(rows[0].two_factor_secret);
}

/** Confere código do app; guarda o último passo usado para o mesmo código não valer duas vezes. */
async function confereCodigo(userId, codigo) {
  const segredo = await segredoDe(userId);
  if (!segredo) return false;
  const passo = totp.verificar(segredo, codigo);
  if (passo === null) return false;
  const { rowCount } = await db.query(
    `UPDATE users SET preferencias = jsonb_set(preferencias, '{_2faPasso}', to_jsonb($2::bigint))
     WHERE id = $1 AND COALESCE((preferencias->>'_2faPasso')::bigint, -1) < $2::bigint`, [userId, passo]);
  return rowCount > 0;
}

async function novosCodigos(userId) {
  const codigos = Array.from({ length: 10 }, () => {
    const c = crypto.randomBytes(5).toString('hex').toUpperCase();
    return `${c.slice(0, 5)}-${c.slice(5)}`;
  });
  await db.transaction(async (tx) => {
    await tx.query('DELETE FROM recovery_codes WHERE user_id = $1', [userId]);
    for (const c of codigos) {
      await tx.query('INSERT INTO recovery_codes (user_id, code_hash) VALUES ($1, $2)', [userId, sha256(c.replace('-', ''))]);
    }
  });
  return codigos;
}

exports.confirmar2fa = async (user, codigo) => {
  if (user.two_factor_ativo) throw new AppError('A verificação em duas etapas já está ligada.', 409);
  if (!(await confereCodigo(user.id, codigo))) throw new AppError('Código incorreto. Confira o app e tente de novo.', 422, 'codigo');
  await db.query('UPDATE users SET two_factor_ativo = true WHERE id = $1', [user.id]);
  return novosCodigos(user.id);
};

exports.desligar2fa = async (user, senha, codigo) => {
  await confereSenha(user.id, senha);
  if (!(await exports.segundoFator(user.id, codigo))) throw new AppError('Código incorreto.', 422, 'codigo');
  await db.query('UPDATE users SET two_factor_ativo = false, two_factor_secret = NULL WHERE id = $1', [user.id]);
  await db.query('DELETE FROM recovery_codes WHERE user_id = $1', [user.id]);
};

exports.gerarCodigos = async (user, senha) => {
  await confereSenha(user.id, senha);
  if (!user.two_factor_ativo) throw new AppError('Ligue a verificação em duas etapas primeiro.', 409);
  return novosCodigos(user.id);
};

/** Código do app OU código de recuperação (que é gasto). */
exports.segundoFator = async (userId, codigo) => {
  const limpo = String(codigo || '').trim();
  if (/^\d{6}$/.test(limpo.replace(/\s/g, ''))) return confereCodigo(userId, limpo);
  const { rowCount } = await db.query(
    `UPDATE recovery_codes SET usado_em = now()
     WHERE id = (SELECT id FROM recovery_codes WHERE user_id = $1 AND code_hash = $2 AND usado_em IS NULL LIMIT 1)`,
    [userId, sha256(limpo.toUpperCase().replace(/[^A-Z0-9]/g, ''))]);
  return rowCount > 0;
};

// ─── Passkeys ───────────────────────────────────────────────
async function guardarDesafio(tipo, desafio, userId = null) {
  const { rows } = await db.query(
    `INSERT INTO auth_challenges (user_id, tipo, desafio, expira_em) VALUES ($1, $2, $3, now() + interval '5 minutes')
     RETURNING id`, [userId, tipo, desafio]);
  return rows[0].id;
}

async function usarDesafio(id, tipo, userId = null) {
  const { rows } = await db.query(
    `UPDATE auth_challenges SET usado_em = now()
     WHERE id = $1 AND tipo = $2 AND usado_em IS NULL AND expira_em > now()
       AND ($3::uuid IS NULL OR user_id = $3::uuid) RETURNING desafio`, [id, tipo, userId]);
  if (!rows[0]) throw new AppError('O pedido expirou. Tente de novo.', 400);
  return rows[0].desafio;
}

exports.listarPasskeys = async (userId) => (await db.query(
  'SELECT id, nome, ultimo_uso, created_at FROM passkeys WHERE user_id = $1 ORDER BY created_at', [userId])).rows
  .map((p) => ({ id: p.id, nome: p.nome, ultimoUso: p.ultimo_uso, criadaEm: p.created_at }));

exports.opcoesRegistro = async (user) => {
  const existentes = (await db.query('SELECT credential_id, transportes FROM passkeys WHERE user_id = $1', [user.id])).rows;
  const opcoes = await webauthn.generateRegistrationOptions({
    rpName: RP_NOME, rpID: env.WEBAUTHN_RP_ID, userName: user.email, userDisplayName: user.nome,
    userID: new TextEncoder().encode(user.id),
    attestationType: 'none',
    excludeCredentials: existentes.map((c) => ({ id: c.credential_id, transports: c.transportes })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  return { desafioId: await guardarDesafio('passkey_registro', opcoes.challenge, user.id), opcoes };
};

exports.registrarPasskey = async (user, desafioId, resposta, nome) => {
  const desafio = await usarDesafio(desafioId, 'passkey_registro', user.id);
  let v;
  try {
    v = await webauthn.verifyRegistrationResponse({
      response: resposta, expectedChallenge: desafio, expectedOrigin: env.WEBAUTHN_ORIGIN,
      expectedRPID: env.WEBAUTHN_RP_ID, requireUserVerification: false,
    });
  } catch (err) {
    throw new AppError(`Não foi possível criar a passkey: ${err.message}`, 400);
  }
  if (!v.verified) throw new AppError('Não foi possível confirmar a passkey.', 400);
  const c = v.registrationInfo.credential;
  await db.query(
    `INSERT INTO passkeys (user_id, credential_id, public_key, contador, transportes, nome) VALUES ($1, $2, $3, $4, $5, $6)`,
    [user.id, c.id, Buffer.from(c.publicKey).toString('base64url'), c.counter, c.transports || [],
      String(nome || 'Passkey').slice(0, 80)]);
  return exports.listarPasskeys(user.id);
};

exports.removerPasskey = async (userId, id) => {
  const { rowCount } = await db.query('DELETE FROM passkeys WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rowCount) throw new AppError('Passkey não encontrada.', 404);
};

exports.opcoesLogin = async () => {
  const opcoes = await webauthn.generateAuthenticationOptions({ rpID: env.WEBAUTHN_RP_ID, userVerification: 'preferred' });
  return { desafioId: await guardarDesafio('passkey_login', opcoes.challenge), opcoes };
};

/** Login com passkey: devolve o usuário. Passkey já é um segundo fator forte (não pede o 2FA). */
exports.entrarComPasskey = async (desafioId, resposta) => {
  const desafio = await usarDesafio(desafioId, 'passkey_login');
  const { rows } = await db.query('SELECT * FROM passkeys WHERE credential_id = $1', [String(resposta?.id || '')]);
  const pk = rows[0];
  if (!pk) throw new AppError('Passkey não reconhecida. Entre com e-mail e senha.', 401);
  let v;
  try {
    v = await webauthn.verifyAuthenticationResponse({
      response: resposta, expectedChallenge: desafio, expectedOrigin: env.WEBAUTHN_ORIGIN,
      expectedRPID: env.WEBAUTHN_RP_ID, requireUserVerification: false,
      credential: { id: pk.credential_id, publicKey: Buffer.from(pk.public_key, 'base64url'),
        counter: Number(pk.contador), transports: pk.transportes },
    });
  } catch {
    throw new AppError('Não foi possível confirmar a passkey.', 401);
  }
  if (!v.verified) throw new AppError('Não foi possível confirmar a passkey.', 401);
  await db.query('UPDATE passkeys SET contador = $2, ultimo_uso = now() WHERE id = $1',
    [pk.id, v.authenticationInfo.newCounter]);
  return users.findById(pk.user_id);
};

// ─── Sessões ────────────────────────────────────────────────
exports.sairDeTodos = (userId) =>
  db.query('UPDATE users SET sessao_versao = sessao_versao + 1 WHERE id = $1 RETURNING sessao_versao', [userId]);

// ─── Exportação e backups ───────────────────────────────────
exports.montarExportacao = async (user) => {
  const produtos = await users.productSlugs(user.id);
  const publico = users.toPublic(user, produtos);
  const [pedidos, config] = await Promise.all([
    db.query(`SELECT o.id, o.status, o.total_centavos, o.created_at, o.pago_em,
                     COALESCE(json_agg(json_build_object('descricao', i.descricao, 'preco', i.preco_unit_centavos))
                       FILTER (WHERE i.id IS NOT NULL), '[]') AS itens
              FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
              WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at`, [user.id]),
    db.query('SELECT produto, ativacao, config FROM product_settings WHERE user_id = $1', [user.id]),
  ]);
  let neura = null;
  if (publico.produtos.some((p) => users.PRODUTOS_NEURAFLOW.includes(p))) {
    try {
      neura = await neuraflow.chamar('GET', '/v1/neura/exportar', { user, produtos, tempo: 120_000 });
    } catch (err) {
      neura = { erro: `Não foi possível incluir os dados da NeuraFlow agora (${err.message}).` };
    }
  }
  const { preferencias, ...conta } = publico;
  return {
    formato: 'neurafield-exportacao-v1', geradoEm: new Date().toISOString(),
    conta: { ...conta, preferencias: Object.fromEntries(Object.entries(preferencias || {}).filter(([k]) => !k.startsWith('_'))) },
    pedidos: pedidos.rows, produtos: config.rows, neuraflow: neura,
  };
};

exports.diasDeBackup = (user) => {
  if (users.ehProprietario(user)) return 30;
  return BACKUP_DIAS[user.plano] || 7;
};

exports.criarBackup = async (user, origem = 'manual') => {
  const dados = await exports.montarExportacao(user);
  const texto = JSON.stringify(dados);
  const { rows } = await db.query(
    `INSERT INTO user_backups (user_id, origem, dados, tamanho) VALUES ($1, $2, $3::jsonb, $4)
     RETURNING id, origem, tamanho, created_at`, [user.id, origem, texto, Buffer.byteLength(texto)]);
  await db.query(`DELETE FROM user_backups WHERE user_id = $1 AND created_at < now() - make_interval(days => $2)`,
    [user.id, exports.diasDeBackup(user)]);
  return rows[0];
};

exports.listarBackups = async (userId) => (await db.query(
  'SELECT id, origem, tamanho, created_at FROM user_backups WHERE user_id = $1 ORDER BY created_at DESC LIMIT 60',
  [userId])).rows.map((b) => ({ id: b.id, origem: b.origem, tamanho: b.tamanho, criadoEm: b.created_at }));
