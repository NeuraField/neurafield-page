/**
 * Cargos da NF: o que cada um pode fazer no painel e quais produtos usa de graça.
 *
 * - "dono" vem de ADMIN_EMAILS (variável do Render): é o único que gerencia os cargos e não pode ser tirado pelo site.
 *   Só vale com o e-mail CONFIRMADO: senão, quem se cadastrasse primeiro com o e-mail de um dono viraria dono.
 * - Os outros ficam em users.cargo e o dono define na aba Equipe do painel:
 *     equipe da NF:  admin, suporte, membro       → os três produtos de graça (nível Core)
 *     de fora:       colaborador                  → divulga, indica, reporta erros e sugere; só a NeuraWave de graça (nível Essencial)
 *                    parceiro (empresa)           → faz o mesmo e recebe os três produtos de graça (nível Core), sem painel
 * - `comissao`: a faixa, em %, de quem indica clientes (services/indicacoes.service). A do colaborador vale para qualquer
 *   conta de fora da equipe que criar o link, mesmo sem cargo.
 * - IA sem limite fica só para as contas de OWNER_EMAILS (as contas da própria NF).
 * - Em produção, qualquer acesso ao painel exige a verificação em duas etapas ligada.
 */
const env = require('./env');

/** Permissões do painel. */
const PERMISSOES = {
  financeiro: 'Visão geral, receita, métricas e despesas',
  suporte: 'Chamados de suporte',
  parceiros: 'Pedidos de parceria',
  catalogo: 'Editar produtos, planos e preços',
  usuarios: 'Lista de contas',
  equipe: 'Dar e tirar cargos',
};

const TODOS_PRODUTOS = ['neurabot', 'neurasheet', 'neurawave'];

const CARGOS = {
  dono: { nome: 'Dono', descricao: 'Tudo, inclusive dar e tirar cargos. Definido no Render (ADMIN_EMAILS).', equipe: true,
    permissoes: Object.keys(PERMISSOES), produtos: TODOS_PRODUTOS, nivel: 'core' },
  admin: { nome: 'Admin', descricao: 'Todo o painel, menos dar e tirar cargos.', equipe: true,
    permissoes: ['financeiro', 'suporte', 'parceiros', 'catalogo', 'usuarios'], produtos: TODOS_PRODUTOS, nivel: 'core' },
  suporte: { nome: 'Suporte', descricao: 'Atende os chamados e os pedidos de parceria.', equipe: true,
    permissoes: ['suporte', 'parceiros'], produtos: TODOS_PRODUTOS, nivel: 'core' },
  membro: { nome: 'Membro', descricao: 'Da equipe, usa os produtos de graça, sem acesso ao painel.', equipe: true,
    permissoes: [], produtos: TODOS_PRODUTOS, nivel: 'core' },
  parceiro: { nome: 'Parceiro', descricao: 'Empresa de fora: indica com comissão de 10% a 50% e recebe os três produtos de graça. Sem acesso ao painel.', equipe: false,
    permissoes: [], produtos: TODOS_PRODUTOS, nivel: 'core', comissao: { min: 10, max: 50 } },
  colaborador: { nome: 'Colaborador', descricao: 'De fora da equipe: divulga, reporta erros, dá sugestões e indica com comissão de 10% a 30%. Só a NeuraWave de graça, sem acesso ao painel.', equipe: false,
    permissoes: [], produtos: ['neurawave'], nivel: 'essencial', comissao: { min: 10, max: 30 } },
};

/** Cargos que o dono pode dar pelo site (o "dono" só pela variável ADMIN_EMAILS). */
const CARGOS_ATRIBUIVEIS = Object.keys(CARGOS).filter((c) => c !== 'dono');

/** Cargo da conta, ou null se for um cliente comum. */
function cargoDe(u) {
  if (!u) return null;
  if (u.email_verificado && env.ADMIN_EMAILS.includes(String(u.email).toLowerCase())) return 'dono';
  return CARGOS[u.cargo] && u.cargo !== 'dono' ? u.cargo : null;
}

/** O e-mail é de um dono ou de uma conta da NF, mas falta confirmar: a pessoa entra normal e a tela diz como liberar. */
const faltaConfirmar = (u) => Boolean(u) && !u.email_verificado
  && [...env.ADMIN_EMAILS, ...env.OWNER_EMAILS].includes(String(u.email).toLowerCase());

const infoDe = (u) => CARGOS[cargoDe(u)] || null;
const permissoesDe = (u) => infoDe(u)?.permissoes || [];
const pode = (u, permissao) => permissoesDe(u).includes(permissao);
/** É da equipe da NF (dono, admin, suporte, membro)? Parceiro e colaborador não são. */
const daEquipe = (u) => Boolean(infoDe(u)?.equipe);

module.exports = { PERMISSOES, CARGOS, CARGOS_ATRIBUIVEIS, cargoDe, infoDe, permissoesDe, pode, daEquipe, faltaConfirmar };
