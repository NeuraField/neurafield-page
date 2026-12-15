/**
 * Cargos da equipe da NF e o que cada um pode fazer no painel.
 *
 * - "dono" vem de ADMIN_EMAILS (variável do Render) e não pode ser tirado pelo site.
 * - Os outros cargos ficam em users.cargo e o dono define na aba Equipe do painel.
 * - Todo cargo usa os três produtos de graça, com o nível Core. A IA sem limite fica só para as contas de
 *   OWNER_EMAILS (as contas da própria NF), para ninguém da equipe gastar a cota de IA de todo mundo.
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
  equipe: 'Gerenciar a equipe e os cargos',
};

const CARGOS = {
  dono: { nome: 'Dono', descricao: 'Tudo, inclusive a equipe.', permissoes: Object.keys(PERMISSOES) },
  admin: { nome: 'Administrador', descricao: 'Tudo, menos gerenciar a equipe.',
    permissoes: ['financeiro', 'suporte', 'parceiros', 'catalogo', 'usuarios'] },
  financeiro: { nome: 'Financeiro', descricao: 'Números da NF: receita, métricas e despesas.', permissoes: ['financeiro'] },
  suporte: { nome: 'Suporte', descricao: 'Atende os chamados e os pedidos de parceria.', permissoes: ['suporte', 'parceiros'] },
  conteudo: { nome: 'Conteúdo e marketing', descricao: 'Textos e preços do catálogo e pedidos de parceria.',
    permissoes: ['catalogo', 'parceiros'] },
  membro: { nome: 'Membro', descricao: 'Usa os produtos de graça, sem acesso ao painel.', permissoes: [] },
};

/** Cargos que o dono pode dar pelo site (o "dono" só pela variável ADMIN_EMAILS). */
const CARGOS_ATRIBUIVEIS = Object.keys(CARGOS).filter((c) => c !== 'dono');

/** Cargo da conta na equipe, ou null se não for da equipe. */
function cargoDe(u) {
  if (!u) return null;
  if (env.ADMIN_EMAILS.includes(String(u.email).toLowerCase())) return 'dono';
  return CARGOS[u.cargo] && u.cargo !== 'dono' ? u.cargo : null;
}

const permissoesDe = (u) => CARGOS[cargoDe(u)]?.permissoes || [];
const pode = (u, permissao) => permissoesDe(u).includes(permissao);

module.exports = { PERMISSOES, CARGOS, CARGOS_ATRIBUIVEIS, cargoDe, permissoesDe, pode };
