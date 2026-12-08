/** Segurança da conta: 2FA, códigos de recuperação, passkeys, sessões, exportação e backups. */
const db = require('../db');
const users = require('../repositories/users.repo');
const seg = require('../services/seguranca.service');
const tokenService = require('../services/token.service');
const AppError = require('../utils/AppError');

exports.resumo = async (req, res) => {
  const [codigos, eventos] = await Promise.all([
    db.query('SELECT count(*)::int AS n FROM recovery_codes WHERE user_id = $1 AND usado_em IS NULL', [req.user.id]),
    db.query(`SELECT tipo, ip, agente, created_at FROM security_events WHERE user_id = $1
              ORDER BY created_at DESC LIMIT 20`, [req.user.id]),
  ]);
  res.json({
    twoFactorAtivo: req.user.two_factor_ativo,
    codigosRestantes: codigos.rows[0].n,
    passkeys: await seg.listarPasskeys(req.user.id),
    eventos: eventos.rows.map((e) => ({ tipo: e.tipo, ip: e.ip, agente: e.agente, em: e.created_at })),
    backupDias: seg.diasDeBackup(req.user),
  });
};

exports.iniciar2fa = async (req, res) => {
  res.json(await seg.iniciar2fa(req.user));
};

exports.confirmar2fa = async (req, res) => {
  const codigos = await seg.confirmar2fa(req.user, req.body.codigo);
  seg.registrar(req.user.id, '2fa_ligado', req);
  res.json({ mensagem: 'Verificação em duas etapas ligada.', codigos });
};

exports.desligar2fa = async (req, res) => {
  await seg.desligar2fa(req.user, req.body.senha, req.body.codigo);
  seg.registrar(req.user.id, '2fa_desligado', req);
  res.json({ mensagem: 'Verificação em duas etapas desligada.' });
};

exports.novosCodigos = async (req, res) => {
  const codigos = await seg.gerarCodigos(req.user, req.body.senha);
  seg.registrar(req.user.id, 'codigos_recuperacao_novos', req);
  res.json({ codigos });
};

exports.listarPasskeys = async (req, res) => res.json(await seg.listarPasskeys(req.user.id));
exports.opcoesPasskey = async (req, res) => res.json(await seg.opcoesRegistro(req.user));
exports.registrarPasskey = async (req, res) => {
  const lista = await seg.registrarPasskey(req.user, req.body.desafioId, req.body.resposta, req.body.nome);
  seg.registrar(req.user.id, 'passkey_criada', req);
  res.status(201).json(lista);
};
exports.removerPasskey = async (req, res) => {
  await seg.removerPasskey(req.user.id, req.params.id);
  seg.registrar(req.user.id, 'passkey_removida', req);
  res.json({ removida: true });
};

/** Sai de todos os aparelhos (inclusive este) e devolve um token novo para continuar aqui. */
exports.sairDeTodos = async (req, res) => {
  const { rows } = await seg.sairDeTodos(req.user.id);
  seg.registrar(req.user.id, 'sair_de_todos', req);
  res.json({ mensagem: 'Todas as outras sessões foram encerradas.',
    token: tokenService.gerar({ id: req.user.id, sessao_versao: rows[0].sessao_versao }) });
};

exports.exportar = async (req, res) => {
  const dados = await seg.montarExportacao(req.user);
  seg.registrar(req.user.id, 'dados_exportados', req);
  res.setHeader('Content-Disposition', `attachment; filename="neurafield-meus-dados-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json(dados);
};

exports.listarBackups = async (req, res) => res.json({ dias: seg.diasDeBackup(req.user), itens: await seg.listarBackups(req.user.id) });

exports.criarBackup = async (req, res) => {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM user_backups WHERE user_id = $1 AND origem = 'manual' AND created_at > now() - interval '1 day'`,
    [req.user.id]);
  if (rows[0].n >= 5) throw new AppError('Você já fez 5 backups hoje. Tente amanhã.', 429);
  const b = await seg.criarBackup(req.user, 'manual');
  seg.registrar(req.user.id, 'backup_criado', req);
  res.status(201).json({ id: b.id, origem: b.origem, tamanho: b.tamanho, criadoEm: b.created_at });
};

exports.baixarBackup = async (req, res) => {
  const { rows } = await db.query('SELECT dados, created_at FROM user_backups WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]);
  if (!rows[0]) throw new AppError('Backup não encontrado.', 404);
  res.setHeader('Content-Disposition',
    `attachment; filename="neurafield-backup-${new Date(rows[0].created_at).toISOString().slice(0, 10)}.json"`);
  res.json(rows[0].dados);
};

exports.apagarBackup = async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM user_backups WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rowCount) throw new AppError('Backup não encontrado.', 404);
  res.json({ removido: true });
};

exports.publicoDe = async (u) => users.toPublic(u, await users.productSlugs(u.id));
