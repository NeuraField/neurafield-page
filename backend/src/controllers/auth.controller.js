/** Cadastro, login e recuperação de senha. */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const env = require('../config/env');
const users = require('../repositories/users.repo');
const tokenService = require('../services/token.service');
const seguranca = require('../services/seguranca.service');
const emailService = require('../services/email.service');
const verificacao = require('../services/verificacao.service');
const { validarEmail } = require('../services/emailDomain.service');
const AppError = require('../utils/AppError');

const BCRYPT_ROUNDS = 12;
// Hash fixo usado quando o e-mail não existe: o login leva o mesmo tempo nos dois casos,
// então ninguém descobre quais e-mails têm conta medindo o tempo de resposta.
const HASH_FALSO = bcrypt.hashSync('senha-que-nao-existe', BCRYPT_ROUNDS);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

async function respostaDeSessao(user) {
  const produtos = await users.productSlugs(user.id);
  return { token: tokenService.gerar(user), usuario: users.toPublic(user, produtos) };
}

exports.cadastro = async (req, res) => {
  const { nome, senha } = req.body;
  const v = await validarEmail(req.body.email);
  if (!v.ok) throw new AppError(v.motivo, 422);

  if (await users.findByEmail(v.email)) throw new AppError('Este e-mail já tem uma conta. Faça login.', 409);

  const user = await users.create({
    nome, email: v.email, senhaHash: await bcrypt.hash(senha, BCRYPT_ROUNDS), termosVersao: env.TERMOS_VERSAO,
  });
  // Sem await: o e-mail (boas-vindas + link de confirmação) não segura a resposta do cadastro
  verificacao.enviar(user, { boasVindas: true }).catch((err) => console.error(`📧 [email] confirmação: ${err.message}`));
  res.status(201).json({ mensagem: 'Conta criada com sucesso', ...(await respostaDeSessao(user)) });
};

exports.login = async (req, res) => {
  const { email, senha } = req.body;
  const user = await users.findByEmail(email, { comSenha: true });
  const confere = await bcrypt.compare(senha, user?.senha_hash || HASH_FALSO);
  if (!user || !confere) throw new AppError('E-mail ou senha incorretos.', 401);
  if (!user.ativo) throw new AppError('Conta desativada. Entre em contato com o suporte.', 403);
  delete user.senha_hash;
  // Com o 2FA ligado, a senha só libera a segunda etapa (token de 5 minutos que não abre a conta)
  if (user.two_factor_ativo) {
    return res.json({ precisa2fa: true, etapa: tokenService.gerarEtapa2fa(user) });
  }
  await users.touchLogin(user.id);
  seguranca.registrar(user.id, 'login', req);
  res.json({ mensagem: 'Login realizado com sucesso', ...(await respostaDeSessao(user)) });
};

/** Segunda etapa do login: código do app autenticador ou código de recuperação. */
exports.login2fa = async (req, res) => {
  let payload;
  try {
    payload = tokenService.verificar(req.body.etapa);
  } catch {
    throw new AppError('A etapa expirou. Entre com a senha de novo.', 401);
  }
  if (payload.etapa !== '2fa') throw new AppError('Pedido inválido.', 400);
  const user = await users.findById(payload.id);
  if (!user?.ativo || !user.two_factor_ativo) throw new AppError('Pedido inválido.', 400);
  if (!(await seguranca.segundoFator(user.id, req.body.codigo))) {
    seguranca.registrar(user.id, '2fa_falhou', req);
    throw new AppError('Código incorreto.', 401, 'codigo');
  }
  await users.touchLogin(user.id);
  seguranca.registrar(user.id, /^\d{6}$/.test(req.body.codigo.replace(/\s/g, '')) ? 'login_2fa' : 'login_codigo_recuperacao', req);
  res.json({ mensagem: 'Login realizado com sucesso', ...(await respostaDeSessao(user)) });
};

exports.opcoesPasskey = async (req, res) => {
  res.json(await seguranca.opcoesLogin());
};

exports.loginPasskey = async (req, res) => {
  const user = await seguranca.entrarComPasskey(req.body.desafioId, req.body.resposta);
  if (!user?.ativo) throw new AppError('Conta não encontrada ou desativada.', 401);
  await users.touchLogin(user.id);
  seguranca.registrar(user.id, 'login_passkey', req);
  res.json({ mensagem: 'Login realizado com sucesso', ...(await respostaDeSessao(user)) });
};

exports.recuperarSenha = async (req, res) => {
  const user = await users.findByEmail(req.body.email);
  if (user?.ativo) {
    const token = crypto.randomBytes(32).toString('hex');
    await db.query(
      `INSERT INTO password_resets (user_id, token_hash, expira_em) VALUES ($1, $2, now() + interval '1 hour')`,
      [user.id, sha256(token)]);
    // Sem await: o tempo de resposta não revela se o e-mail tem conta
    emailService.enviarRecuperacaoSenha(user, `${env.FRONTEND_URL}/redefinir-senha?token=${token}`).catch(() => {});
  }
  // Sempre a mesma resposta, para não revelar se o e-mail tem conta
  res.json({ mensagem: 'Se o e-mail tiver uma conta, enviaremos as instruções de recuperação.' });
};

exports.redefinirSenha = async (req, res) => {
  const { token, senha } = req.body;
  await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `UPDATE password_resets SET usado_em = now()
       WHERE token_hash = $1 AND usado_em IS NULL AND expira_em > now() RETURNING user_id`, [sha256(token)]);
    if (!rows[0]) throw new AppError('Link inválido ou expirado. Peça uma nova recuperação de senha.', 400);
    // sessao_versao + 1: quem estava logado com a senha antiga (inclusive um invasor) é desconectado
    await tx.query('UPDATE users SET senha_hash = $2, sessao_versao = sessao_versao + 1 WHERE id = $1', [rows[0].user_id, await bcrypt.hash(senha, BCRYPT_ROUNDS)]);
  });
  res.json({ mensagem: 'Senha redefinida. Você já pode entrar com a nova senha.' });
};

/** Link do e-mail de confirmação. Não precisa estar logado (a pessoa pode abrir o link em outro aparelho). */
exports.verificarEmail = async (req, res) => {
  const id = await verificacao.confirmar(req.body.token);
  if (!id) throw new AppError('Link inválido ou expirado. Entre na sua conta e peça um novo e-mail de confirmação.', 400);
  // Só a mensagem: quem estiver logado recarrega o próprio perfil pelo token de sessão
  res.json({ mensagem: 'E-mail confirmado!' });
};

exports.BCRYPT_ROUNDS = BCRYPT_ROUNDS;
