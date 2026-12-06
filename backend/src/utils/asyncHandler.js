/** Repassa erros de funções async para o errorHandler (evita try/catch em todo controller). */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
