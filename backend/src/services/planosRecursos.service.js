/**
 * Tabela pública do que cada plano libera. A verdade está na neura-api (servicos/planos.py, que aplica os limites);
 * aqui fica uma cópia para a página de planos responder na hora, sem acordar a neura-api a cada visitante.
 *
 * Mudou o planos.py? Gere a cópia de novo, em neuraflow/services/neura-api:
 *   python -c "import json; from neura_api.servicos import planos; print(json.dumps(planos.tabela(), ensure_ascii=False, indent=2))"
 * Se alguém esquecer, a tabela se corrige sozinha na memória assim que a neura-api estiver acordada, e o log avisa.
 */
const neuraflow = require('./neuraflow.service');

const DE_HORA_EM_HORA = 60 * 60_000;
let tabela = require('../config/planosRecursos.json');
let conferidaEm = 0;

/** Compara com a neura-api, em segundo plano e só se ela já estiver acordada por outro motivo. */
async function conferir() {
  conferidaEm = Date.now();
  const nova = await neuraflow.chamar('GET', '/v1/planos', { tempo: 10_000 });
  if (!nova?.planos) return;
  if (JSON.stringify(nova) !== JSON.stringify(tabela)) console.warn('⚠️  planosRecursos.json está diferente da neura-api: gere a cópia de novo.');
  tabela = nova;
}

exports.ler = () => {
  if (neuraflow.acordada() && Date.now() - conferidaEm > DE_HORA_EM_HORA) conferir().catch(() => {});
  return tabela;
};
exports.conferir = conferir;
