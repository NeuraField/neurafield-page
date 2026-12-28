/**
 * Chamadas do próprio servidor do site à neura-api (backup, exportação, suporte, painel interno).
 * O proxy do navegador fica em routes/neuraflow.routes.js; este é para o backend falar direto.
 */
const env = require('../config/env');
const users = require('../repositories/users.repo');

const CHAVE_DEV = 'dev-chave-servico-nao-use-em-producao';

/** Plano e produtos que a neura-api deve considerar hoje. `produtos` são os comprados (users.productSlugs). */
const acesso = (user, produtos = []) => ({
  plano: users.planoNeuraflow(user),
  produtos: users.toPublic(user, produtos).produtos.filter((p) => users.PRODUTOS_NEURAFLOW.includes(p)),
});

function cabecalhos(user, produtos = []) {
  const h = { 'X-NF-Chave-Servico': env.NEURAFLOW_CHAVE_SERVICO || CHAVE_DEV };
  if (user) {
    const a = acesso(user, produtos);
    h['X-NF-Usuario'] = user.id;
    h['X-NF-Plano'] = a.plano;
    h['X-NF-Produtos'] = a.produtos.join(',');
  }
  return h;
}

/** Quando a neura-api respondeu pela última vez (ela dorme no plano grátis; ninguém deve acordá-la à toa). */
let respondeuEm = 0;
const marcarAcordada = () => { respondeuEm = Date.now(); };
const acordada = () => Date.now() - respondeuEm < 10 * 60_000;

/**
 * Chama a neura-api e devolve a resposta aberta, para quem vai passar o corpo adiante sem guardar na memória.
 * `user` = null para rotas só com a chave de serviço. Lança erro com .status.
 */
async function abrir(metodo, caminho, { user = null, produtos = [], corpo, sinal }) {
  const headers = cabecalhos(user, produtos);
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  let r;
  try {
    r = await fetch(`${env.NEURAFLOW_URL}${caminho}`, {
      method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: sinal,
    });
  } catch (err) {
    const e = new Error('Os produtos NeuraFlow estão fora do ar no momento.');
    e.status = 503; e.causa = err.message;
    throw e;
  }
  marcarAcordada();
  if (!r.ok) {
    const dados = lerJson(await r.text());
    const e = new Error(dados?.erro || `neura-api respondeu ${r.status}`);
    // 401 é a chave de serviço errada, não o login de quem está no site (401 deslogaria a pessoa)
    e.status = r.status === 401 ? 502 : r.status;
    throw e;
  }
  return r;
}

function lerJson(texto) {
  try { return texto ? JSON.parse(texto) : null; } catch { return { erro: texto.slice(0, 200) }; }
}

/** Chama a neura-api e devolve o JSON da resposta. */
async function chamar(metodo, caminho, { tempo = 60_000, ...opcoes } = {}) {
  return lerJson(await (await abrir(metodo, caminho, { ...opcoes, sinal: AbortSignal.timeout(tempo) })).text());
}

module.exports = { chamar, abrir, acesso, cabecalhos, acordada, marcarAcordada, CHAVE_DEV };
