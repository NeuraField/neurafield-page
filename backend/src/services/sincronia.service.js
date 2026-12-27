/**
 * Conta para a neura-api quem tem acesso hoje. Ela só fica sabendo do plano quando o cliente abre o NeuraManager: sem
 * isto, o bot de quem parou de pagar continuaria respondendo (e gastando IA) para sempre.
 *
 * A lista precisa estar COMPLETA: quem fica de fora perde o acesso. Por isso o plano e os produtos saem da mesma função
 * que o proxy usa (donos, equipe, parceiros, colaboradores e compradores avulsos incluídos).
 */
const users = require('../repositories/users.repo');
const neuraflow = require('./neuraflow.service');

/** Todas as contas que têm ou já tiveram acesso, com o que vale hoje. */
exports.montarLista = async () => (await users.listarComProdutos())
  .map(({ user, produtos, jaTeveProduto }) => ({ usuario: user.id, ...neuraflow.acesso(user, produtos),
    jaTeve: jaTeveProduto || Boolean(user.teste_usado_em) || user.plano !== 'gratuito' }))
  .filter((c) => c.jaTeve || c.produtos.length || c.plano !== 'gratuito')
  .map(({ jaTeve, ...conta }) => conta);

exports.sincronizarContas = async () => {
  const contas = await exports.montarLista();
  if (!contas.length) return 'nenhuma conta com produtos';   // a neura-api recusa lista vazia
  // A neura-api pode estar dormindo: espera ela acordar
  const r = await neuraflow.chamar('POST', '/v1/admin/contas', { corpo: { contas }, tempo: 120_000 });
  return `${r.ativas} enviadas, ${r.encerradas} encerradas`;
};

const marcadas = new Map();
/**
 * Pede a sincronia de uma conta daqui a pouco. A espera deixa a transação do pagamento terminar e junta mudanças seguidas
 * (uma troca de plano mexe no acesso duas vezes).
 */
exports.agendar = (userId, espera = 5000) => {
  clearTimeout(marcadas.get(userId));
  marcadas.set(userId, setTimeout(() => { marcadas.delete(userId); exports.sincronizarConta(userId); }, espera).unref());
};

/** Uma conta só, logo depois de o plano mudar (compra, reembolso, cancelamento). Nunca lança erro. */
exports.sincronizarConta = async (userId) => {
  try {
    const user = await users.findById(userId);
    if (!user) return false;
    // Qualquer rota com o plano no cabeçalho serve: a neura-api guarda o que recebe
    await neuraflow.chamar('GET', '/v1/neura/recursos', { user, produtos: await users.productSlugs(userId), tempo: 90_000 });
    return true;
  } catch (err) {
    console.error(`Sincronia da conta ${userId} falhou (a sincronia diária corrige):`, err.message);
    return false;
  }
};
