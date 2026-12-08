/** Erro com status HTTP, tratado pelo errorHandler. `campo` diz ao frontend em qual campo mostrar a mensagem. */
class AppError extends Error {
  constructor(mensagem, status = 400, campo) { super(mensagem); this.status = status; this.campo = campo; }
}
module.exports = AppError;
