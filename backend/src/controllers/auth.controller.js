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
const tentativas = require('../services/tentativas.service');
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
    origem: req.body.origem,
  });
  // Sem await: o e-mail (boas-vindas + link de confirmação) não segura a resposta do cadastro
  verificacao.enviar(user, { boasVindas: true }).catch((err) => console.error(`📧 [email] confirmação: ${err.message}`));
  res.status(201).json({ mensagem: 'Conta criada com sucesso', ...(await respostaDeSessao(user)) });
};

exports.login = async (req, res) => {
  const { email, senha } = req.body;
  const user = await users.findByEmail(email, { comSenha: true });
  const chave = tentativas.chaveDoEmail(email);
  await tentativas.conferir(chave, req.ip, { porIp: 10, total: 30, userId: user?.id });
  const confere = await bcrypt.compare(senha, user?.senha_hash || HASH_FALSO);
  if (!user || !confere) {
    await tentativas.registrar(chave, req.ip);
    throw new AppError('E-mail ou senha incorretos.', 401);
  }
  await tentativas.esquecer(chave, req.ip);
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
  const chave = `2fa:${user.id}`;
  await tentativas.conferir(chave, req.ip, { porIp: 5, total: 10, userId: user.id });
  if (!(await seguranca.segundoFator(user.id, req.body.codigo))) {
    seguranca.registrar(user.id, '2fa_falhou', req);
    // Quem chegou aqui já acertou a senha: a pessoa precisa saber
    if (await tentativas.registrar(chave, req.ip) === 5) {
      seguranca.avisar(user, 'Alguém pode ter a sua senha', 'Alguém digitou a sua senha certa e errou várias vezes o código da verificação em duas etapas.');
    }
    throw new AppError('Código incorreto.', 401, 'codigo');
  }
  await tentativas.esquecer(chave, req.ip);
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

/**
 * Freio por conta: 1 e-mail por minuto, 3 por hora e 10 por dia. Ninguém fica trancado para fora: cada pedido aceito
 * manda um link válido por 1 hora para o e-mail da própria pessoa.
 */
async function podeMandarLink(userId) {
  const { rows: [n] } = await db.query(
    `SELECT count(*)::int AS dia, count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS hora,
            count(*) FILTER (WHERE created_at > now() - interval '1 minute')::int AS minuto
     FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '1 day'`, [userId]);
  return n.minuto < 1 && n.hora < 3 && n.dia < 10;
}

exports.recuperarSenha = async (req, res) => {
  const user = await users.findByEmail(req.body.email);
  if (user?.ativo && await podeMandarLink(user.id)) {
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
  const { user, passkeys } = await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      `UPDATE password_resets SET usado_em = now()
       WHERE token_hash = $1 AND usado_em IS NULL AND expira_em > now() RETURNING user_id`, [sha256(token)]);
    if (!rows[0]) throw new AppError('Link inválido ou expirado. Peça uma nova recuperação de senha.', 400);
    const { rows: [antes] } = await tx.query('SELECT email_verificado FROM users WHERE id = $1 FOR UPDATE', [rows[0].user_id]);
    // E-mail nunca confirmado: outra pessoa pode ter criado a conta e ligado o código dela. Este link chegou na caixa
    // do dono do e-mail, então a conta é dele: o código sai e o e-mail fica confirmado.
    if (!antes.email_verificado) {
      await tx.query(`UPDATE users SET email_verificado = true, two_factor_ativo = false, two_factor_secret = NULL WHERE id = $1`, [rows[0].user_id]);
      await tx.query('DELETE FROM recovery_codes WHERE user_id = $1', [rows[0].user_id]);
    }
    // sessao_versao + 1: quem estava logado com a senha antiga (inclusive um invasor) é desconectado
    const { rows: [conta] } = await tx.query(
      `UPDATE users SET senha_hash = $2, sessao_versao = sessao_versao + 1 WHERE id = $1
       RETURNING id, email, email_verificado`, [rows[0].user_id, await bcrypt.hash(senha, BCRYPT_ROUNDS)]);
    await seguranca.invalidarLinksDeSenha(tx, conta.id);
    // Passkey entra sem senha e sem código: se um invasor criou uma, só apagando ele sai de vez
    const { rowCount } = await tx.query('DELETE FROM passkeys WHERE user_id = $1 RETURNING id', [conta.id]);
    return { user: conta, passkeys: rowCount };
  });
  await tentativas.esquecer(tentativas.chaveDoEmail(user.email));
  await tentativas.esquecer(`2fa:${user.id}`);
  seguranca.registrar(user.id, 'senha_redefinida', req);
  seguranca.avisar(user, 'Sua senha foi redefinida', 'A senha da sua conta na NeuraField acabou de ser trocada pelo link de "esqueci minha senha".');
  res.json({ mensagem: `Senha redefinida. Você já pode entrar com a nova senha.${
    passkeys ? ' Por segurança, removemos as passkeys da conta: crie outra em Privacidade e segurança.' : ''}` });
};

/** Link do e-mail de confirmação. Cliente não precisa estar logado (pode abrir em outro aparelho); conta da NF, sim. */
exports.verificarEmail = async (req, res) => {
  const id = await verificacao.confirmar(req.body.token, req.user?.id);
  if (!id) throw new AppError('Link inválido ou expirado. Entre na sua conta e peça um novo e-mail de confirmação.', 400);
  // Só a mensagem: quem estiver logado recarrega o próprio perfil pelo token de sessão
  res.json({ mensagem: 'E-mail confirmado!' });
};

exports.BCRYPT_ROUNDS = BCRYPT_ROUNDS;
