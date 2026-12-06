/** Autenticação JWT e controle de permissão por papel. */
const User = require('../models/User');
const tokenService = require('../services/token.service');

function autenticar(req, res, next) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ erro: 'Token não fornecido' });
  try {
    req.userId = tokenService.verificar(h.split(' ')[1]).id;
    next();
  } catch {
    return res.status(401).json({ erro: 'Token inválido ou expirado' });
  }
}

function autorizar(...roles) {
  return async (req, res, next) => {
    const user = await User.findById(req.userId);
    if (!user || !roles.includes(user.role)) return res.status(403).json({ erro: 'Acesso negado' });
    next();
  };
}

/** Libera rotas do NeuraManager apenas para quem já comprou um produto. */
async function exigirProduto(req, res, next) {
  const user = await User.findById(req.userId);
  if (!user?.produtos?.length) return res.status(403).json({ erro: 'O NeuraManager é liberado após a compra de um produto.' });
  next();
}

module.exports = { autenticar, autorizar, exigirProduto };
