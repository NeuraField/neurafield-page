/** Autenticação JWT e controle de permissão por papel. */
const users = require('../repositories/users.repo');
const tokenService = require('../services/token.service');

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
    user.role = users.papel(user);
    req.user = user;
    req.userId = user.id;
    next();
  } catch (err) {
    next(err);
  }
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

module.exports = { autenticar, autorizar, exigirProduto };
