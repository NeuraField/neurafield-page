/** Perfil, senha e preferências do usuário logado. */
const bcrypt = require('bcryptjs');
const users = require('../repositories/users.repo');
const { validarEmail } = require('../services/emailDomain.service');
const { BCRYPT_ROUNDS } = require('./auth.controller');
const db = require('../db');
const seguranca = require('../services/seguranca.service');
const tokenService = require('../services/token.service');
const verificacao = require('../services/verificacao.service');
const cargos = require('../config/cargos');
const AppError = require('../utils/AppError');

const publico = async (u) => users.toPublic(u, await users.productSlugs(u.id));

exports.perfil = async (req, res) => {
  // Quem abre o painel da NF digita a senha toda semana; os outros continuam dentro enquanto usam o site
  const token = cargos.permissoesDe(req.user).length ? null : tokenService.renovar(req.sessao, req.user);
  res.json({ usuario: await publico(req.user), ...(token ? { token } : {}) });
};

exports.atualizarPerfil = async (req, res) => {
  let { email } = req.body;
  if (email && email !== req.user.email) {
    // Quem troca o e-mail passa a poder criar uma senha nova: só o dono da conta pode
    if (!req.body.senha) throw new AppError('Para trocar o e-mail, digite sua senha.', 422, 'senha');
    await seguranca.confirmarDono(req.user, req.body);
    const v = await validarEmail(email);
    if (!v.ok) throw new AppError(v.motivo, 422);
    if (await users.findByEmail(v.email)) throw new AppError('Este e-mail já está em uso.', 409);
    await verificacao.conferirEnvio(req.user.id);
    email = v.email;
  }
  const atualizado = await users.updateProfile(req.user.id, { nome: req.body.nome, email });
  // E-mail novo volta a ser "não confirmado": manda o link para o endereço novo
  if (email && email !== req.user.email) {
    await seguranca.invalidarLinksDeSenha(db, req.user.id);
    seguranca.registrar(req.user.id, 'email_trocado', req);
    // Vai para o endereço ANTIGO: é ele que a pessoa ainda lê se não foi ela que trocou
    seguranca.avisar(req.user, 'O e-mail da sua conta mudou', `O novo endereço é ${email}. Se não foi você, responda este e-mail para a nossa equipe ajudar.`);
    verificacao.enviar(atualizado).catch((err) => console.error(`📧 [email] confirmação: ${err.message}`));
  }
  res.json({ usuario: await publico(atualizado) });
};

// Confere os primeiros bytes: o texto diz "image/png", mas o conteúdo tem que ser mesmo uma imagem.
const ASSINATURAS = { jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' };

exports.salvarFoto = async (req, res) => {
  const [, tipo, base64] = req.body.foto.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!ASSINATURAS[tipo](Buffer.from(base64.slice(0, 32), 'base64'))) throw new AppError('Este arquivo não é uma imagem válida.', 422);
  res.json({ usuario: await publico(await users.updateFoto(req.user.id, req.body.foto)) });
};

exports.removerFoto = async (req, res) => {
  res.json({ usuario: await publico(await users.updateFoto(req.user.id, null)) });
};

/** Manda de novo o link de confirmação do e-mail (um por minuto, 5 por dia). */
exports.reenviarConfirmacao = async (req, res) => {
  if (req.user.email_verificado) throw new AppError('Seu e-mail já está confirmado.', 409);
  await verificacao.conferirEnvio(req.user.id);
  await verificacao.enviar(req.user);
  res.json({ mensagem: `Enviamos um novo link para ${req.user.email}. Veja também a caixa de spam.` });
};

exports.trocarSenha = async (req, res) => {
  await seguranca.confereSenha(req.user.id, req.body.atual);
  await users.updatePassword(req.user.id, await bcrypt.hash(req.body.nova, BCRYPT_ROUNDS));
  await seguranca.invalidarLinksDeSenha(db, req.user.id);
  seguranca.registrar(req.user.id, 'senha_trocada', req);
  seguranca.avisar(req.user, 'Sua senha foi trocada', 'A senha da sua conta na NeuraField acabou de ser trocada.');
  // Por padrão os outros aparelhos saem: quem troca a senha quase sempre quer tirar alguém. A passkey entra sem senha,
  // então vai junto: se foi essa pessoa que criou, ela voltaria na hora
  if (req.body.sairDosOutros !== false) {
    const { rowCount: passkeys } = await db.query('DELETE FROM passkeys WHERE user_id = $1 RETURNING id', [req.user.id]);
    const { rows } = await seguranca.sairDeTodos(req.user.id);
    const token = tokenService.gerar({ id: req.user.id, sessao_versao: rows[0].sessao_versao });
    return res.json({ mensagem: `Senha atualizada. Os outros aparelhos foram desconectados.${
      passkeys ? ' As passkeys também saíram: crie outra em Privacidade e segurança.' : ''}`, token });
  }
  res.json({ mensagem: 'Senha atualizada.' });
};

exports.salvarPreferencias = async (req, res) => {
  res.json({ preferencias: await users.mergePreferences(req.user.id, req.body) });
};

exports.listar = async (req, res) => {
  const lista = await users.listActive();
  res.json({ total: lista.length, usuarios: lista.map((u) => users.toPublic(u)) });
};

/**
 * Começa o teste grátis do Core (TESTE_DIAS dias). Uma vez por conta e só para quem nunca pagou nada:
 * quem já é cliente não precisa de teste. O UPDATE só passa se teste_usado_em ainda for nulo (sem corrida).
 */
exports.comecarTeste = async (req, res) => {
  const env = require('../config/env');
  const u = req.user;
  if (!env.TESTE_DIAS) throw new AppError('O teste grátis não está disponível agora.', 404);
  if (users.contaDaNF(u)) throw new AppError('Sua conta da NeuraField já tem o Core.', 409);
  if (cargos.cargoDe(u)) throw new AppError('Sua conta já tem produtos liberados pela NeuraField.', 409);
  if (u.teste_usado_em) throw new AppError('Você já usou o seu teste grátis.', 409);
  // E-mail confirmado: evita criar contas com e-mails falsos só para ganhar vários testes
  if (!u.email_verificado) throw new AppError('Confirme seu e-mail para começar o teste grátis.', 403, 'email');
  if (users.planoAtivo(u)) throw new AppError('Você já tem um plano ativo.', 409);
  const { rows: pagos } = await db.query("SELECT 1 FROM orders WHERE user_id = $1 AND status = 'pago' LIMIT 1", [u.id]);
  if (pagos.length) throw new AppError('O teste grátis é para quem ainda não é cliente.', 409);
  const { rows } = await db.query(
    `UPDATE users SET plano = $2, plano_expira_em = now() + make_interval(days => $3), teste_usado_em = now()
     WHERE id = $1 AND teste_usado_em IS NULL RETURNING id`, [u.id, users.PLANO_TESTE, env.TESTE_DIAS]);
  if (!rows.length) throw new AppError('Você já usou o seu teste grátis.', 409);
  const atualizado = await users.findById(u.id);
  require('../services/email.service').enviarTesteComecou(atualizado, env.TESTE_DIAS).catch(() => {});
  res.status(201).json({ usuario: await publico(atualizado) });
};

exports.excluirConta = async (req, res) => {
  await require('../services/conta.service').excluir(req.user, req.body);
  res.json({ mensagem: 'Sua conta foi excluída. Sentiremos sua falta!' });
};
