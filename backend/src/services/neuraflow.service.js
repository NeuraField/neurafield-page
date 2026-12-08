/**
 * Chamadas do próprio servidor do site à neura-api (backup, exportação, suporte, painel interno).
 * O proxy do navegador fica em routes/neuraflow.routes.js; este é para o backend falar direto.
 */
const env = require('../config/env');
const users = require('../repositories/users.repo');

const CHAVE_DEV = 'dev-chave-servico-nao-use-em-producao';

function cabecalhos(user, produtos = []) {
  const h = { 'X-NF-Chave-Servico': env.NEURAFLOW_CHAVE_SERVICO || CHAVE_DEV };
  if (user) {
    const p = users.toPublic(user, produtos);
    h['X-NF-Usuario'] = user.id;
    h['X-NF-Plano'] = p.proprietario ? 'proprietario' : p.plano;
    h['X-NF-Produtos'] = p.produtos.filter((x) => users.PRODUTOS_NEURAFLOW.includes(x)).join(',');
  }
  return h;
}

/** Chama a neura-api. `user` = null para rotas só com a chave de serviço. Lança erro com .status. */
async function chamar(metodo, caminho, { user = null, produtos = [], corpo, tempo = 60_000 } = {}) {
  const headers = cabecalhos(user, produtos);
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  let r;
  try {
    r = await fetch(`${env.NEURAFLOW_URL}${caminho}`, {
      method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(tempo),
    });
  } catch (err) {
    const e = new Error('Os produtos NeuraFlow estão fora do ar no momento.');
    e.status = 503; e.causa = err.message;
    throw e;
  }
  const texto = await r.text();
  let dados;
  try { dados = texto ? JSON.parse(texto) : null; } catch { dados = { erro: texto.slice(0, 200) }; }
  if (!r.ok) {
    const e = new Error(dados?.erro || `neura-api respondeu ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return dados;
}

exports.chamar = chamar;
