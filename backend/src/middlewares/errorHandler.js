/** Tratamento central de erros e rota não encontrada. */
const { erroDeConexao } = require('../db');

function notFound(req, res) {
  res.status(404).json({ erro: `Rota ${req.method} ${req.path} não encontrada` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Erros do PostgreSQL
  if (err.code === '23505') return res.status(409).json({ erro: 'Registro já existe' });          // unique_violation
  if (err.code === '22P02') return res.status(400).json({ erro: 'Identificador inválido' });      // invalid_text_representation
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Conteúdo grande demais. Diminua e tente de novo.' });

  // Banco fora do ar: 503 diz ao navegador (e ao Mercado Pago) que vale a pena tentar de novo
  if (!err.status && erroDeConexao(err)) {
    console.error('❌ Banco sem resposta:', err.message);
    return res.set('Retry-After', '30').status(503).json({ erro: 'Não conseguimos responder agora. Tente de novo em um minuto.' });
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    erro: status >= 500 && !err.status ? 'Erro interno do servidor' : err.message,
    ...(err.campo ? { campo: err.campo } : {}),
  });
}

module.exports = { notFound, errorHandler };
