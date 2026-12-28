/** Autenticação JWT e controle de permissão por papel. */
const users = require('../repositories/users.repo');
const tokenService = require('../services/token.service');
const cargos = require('../config/cargos');

/** Exige um token válido e carrega o usuário em req.user. */
async function autenticar(req, res, next) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ erro: 'Token não fornecido' });
  let payload;
  try {
    payload = tokenService.verificar(h.slice(7));
  } catch {
    return res.status(401).json({ erro: 'Sessão expirada. Entre novamente.' });
  }
  try {
    const user = await users.findById(payload.id);
    if (!user || !user.ativo) return res.status(401).json({ erro: 'Conta não encontrada ou desativada.' });
    // Token da etapa do 2FA não abre a conta; token de antes de "sair de todos os dispositivos" também não
    if (payload.etapa || (payload.v ?? 0) !== (user.sessao_versao ?? 0)) {
      return res.status(401).json({ erro: 'Sessão expirada. Entre novamente.' });
    }
    user.role = users.papel(user);
    req.user = user;
    req.userId = user.id;
    req.sessao = payload;
    next();
  } catch (err) {
    next(err);
  }
}

/** Login opcional: com um token válido preenche req.user; sem ele, segue como visitante. */
async function talvezLogado(req, res, next) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = tokenService.verificar(h.slice(7));
      const u = p.etapa ? null : await users.findById(p.id);
      if (u?.ativo && (p.v ?? 0) === (u.sessao_versao ?? 0)) req.user = u;
    } catch { /* visitante */ }
  }
  next();
}

function autorizar(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ erro: 'Acesso negado' });
    next();
  };
}

/** Libera o NeuraManager para quem tem produto ativo ou plano pago. */
async function exigirProduto(req, res, next) {
  try {
    const produtos = await users.productSlugs(req.user.id);
    if (!users.toPublic(req.user, produtos).temAcessoManager) {
      return res.status(403).json({ erro: 'O NeuraManager é liberado após a compra de um produto ou plano.' });
    }
    req.produtos = produtos;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Área da equipe da NF: exige o cargo com a permissão pedida (src/config/cargos.js) e, em produção,
 * a verificação em duas etapas ligada. Sem permissão: só precisa ter algum acesso ao painel.
 */
function exigirPermissao(permissao) {
  return (req, res, next) => {
    if (cargos.faltaConfirmar(req.user)) {
      return res.status(403).json({ erro: 'Confirme seu e-mail para abrir o painel da NF. O link vai pelo botão "Reenviar link", no aviso do topo do site.' });
    }
    const perms = cargos.permissoesDe(req.user);
    if (permissao ? !perms.includes(permissao) : !perms.length) return res.status(403).json({ erro: 'Acesso negado' });
    if (require('../config/env').isProd && !req.user.two_factor_ativo) {
      return res.status(403).json({ erro: 'Ligue a verificação em duas etapas para abrir o painel da NF.' });
    }
    next();
  };
}

module.exports = { autenticar, talvezLogado, autorizar, exigirProduto, exigirPermissao };
