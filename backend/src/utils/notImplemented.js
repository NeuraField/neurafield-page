/** Resposta padrão para rotas reservadas que ainda serão desenvolvidas. */
module.exports = (nome) => (req, res) =>
  res.status(501).json({ erro: `${nome}: em desenvolvimento.`, rota: `${req.method} ${req.originalUrl}` });
