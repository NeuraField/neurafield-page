/** Tratamento central de erros e rota não encontrada. */
function notFound(req, res) {
  res.status(404).json({ erro: `Rota ${req.method} ${req.path} não encontrada` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Erros do PostgreSQL
  if (err.code === '23505') return res.status(409).json({ erro: 'Registro já existe' });          // unique_violation
  if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido' });      // invalid_text_representation
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    erro: status >= 500 && !err.status ? 'Erro interno do servidor' : err.message,
    ...(err.campo ? { campo: err.campo } : {}),
  });
}

module.exports = { notFound, errorHandler };
