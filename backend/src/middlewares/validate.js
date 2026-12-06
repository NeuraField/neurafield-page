/**
 * Valida req.body (ou outra parte da requisição) com um schema zod.
 * Em caso de erro devolve 400 com a primeira mensagem; em sucesso troca o valor
 * pelo resultado já limpo (trim, minúsculas, valores padrão...).
 */
module.exports = (schema, onde = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[onde] ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    return res.status(400).json({ erro: issue?.message || 'Dados inválidos', campo: issue?.path?.join('.') || undefined });
  }
  if (onde === 'body') req.body = result.data;
  else req.valid = { ...(req.valid || {}), [onde]: result.data };
  next();
};
