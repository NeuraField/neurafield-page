/** Tratamento central de erros e rota não encontrada. */
function notFound(req, res) {
  res.status(404).json({ erro: `Rota ${req.method} ${req.path} não encontrada` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ erro: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.code === 11000) return res.status(409).json({ erro: 'Registro já existe' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ erro: status >= 500 ? 'Erro interno do servidor' : err.message });
}

module.exports = { notFound, errorHandler };
