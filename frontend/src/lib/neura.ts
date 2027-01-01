import type { Cargo, Permissao } from './types';
/** Tipos da Neura (prompts e memória), planos, planilhas guardadas, fontes de dados, segurança e painel da NF. */
import type { ProdutoNeura } from './neuraflow';

export type Escopo = 'global' | ProdutoNeura;
export type Nivel = 'essencial' | 'core' | 'proprietario' | null;

export interface RecursosPlano {
  nivel: Nivel;
  nome: string;
  resumo: string;
  creditos: Record<ProdutoNeura, number | null>;
  memoria: { ativa: boolean; integrada: boolean; max_lembrancas: number; dias: number | null; por_pedido: number };
  prompts: { global_max: number; produto_max: number };
  neurabot: { canais: number; historico_dias: number };
  neurasheet: { max_mb: number; max_total_mb?: number; max_arquivos: number; versoes: number; fontes: number; busca_automatica: boolean; criar_com_ia: boolean };
  neurawave: { posts_mes: number; /** Envio de fotos e vídeos por mês (null = sem limite). Falta na API antiga. */ envio_mb?: number | null; redes: number; tipos_redes?: string[]; aprender_com_resultados: boolean };
  backup_dias: number;
  suporte: string;
}

export interface TabelaPlanos { planos: Record<'essencial' | 'core', Omit<RecursosPlano, 'nivel'>>; produtos: ProdutoNeura[] }

export interface NeuraConfig {
  prompts: Record<Escopo, { prompt: string; atualizado_em: string | null }>;
  opcoes: { memoria_ativa: boolean; memoria_integrada: boolean; aprender_automatico: boolean };
  limites: { global_max: number; produto_max: number; memoria: RecursosPlano['memoria']; nivel: Nivel };
}

export interface Memoria { id: number; produto: Escopo; tipo: 'conversa' | 'fato' | 'resumo'; texto: string; fixa: boolean; criado_em: string }
export interface ListaMemorias { itens: Memoria[]; totais: Partial<Record<Escopo, number>>; maximo_por_produto: number; dias: number | null }

export interface UsoProduto { ilimitado: boolean; limite: number | null; usado: number; restante: number | null; percentual: number | null; chamadas: number }

// ─── NeuraSheet guardada ────────────────────────────────────
export type Celula = string | number | boolean | null;
export interface DadosPlanilha { colunas: string[]; linhas: Celula[][] }
export interface PlanilhaResumo {
  id: string; nome: string; tamanho: number; origem: 'upload' | 'criada' | 'ia' | 'fonte'; versao: number;
  colunas: number; linhas: number; criado_em: string; atualizado_em: string;
}
export interface Planilha extends PlanilhaResumo { dados: DadosPlanilha; observacoes?: string; alteracoes?: string[] }
export interface ListaPlanilhas { itens: PlanilhaResumo[]; uso: { arquivos: number; max_arquivos: number; /** Com as versões guardadas. */ bytes: number; max_mb: number; max_total_mb?: number; versoes: number } }
export interface VersaoPlanilha { id: number; versao: number; motivo: string; criado_em: string; linhas: number; colunas: number }

export interface Fonte {
  id: string; tipo: 'busca' | 'entrada'; nome: string; url: string; tem_credencial: boolean; planilha_id: string;
  modo: 'substituir' | 'acrescentar'; a_cada_horas: number | null; ultima_execucao: string | null; ultimo_status: string;
  criado_em: string; token?: string;
}
export interface ListaFontes { itens: Fonte[]; max_fontes: number; busca_automatica: boolean }
export interface NovaFonte {
  tipo: 'busca' | 'entrada'; nome: string; url?: string; autorizacao?: string; planilha_id?: string | null;
  modo: 'substituir' | 'acrescentar'; a_cada_horas?: number | null;
}

// ─── Segurança ──────────────────────────────────────────────
export interface Passkey { id: string; nome: string; ultimoUso: string | null; criadaEm: string }
export interface ResumoSeguranca {
  twoFactorAtivo: boolean; codigosRestantes: number; passkeys: Passkey[]; backupDias: number;
  eventos: { tipo: string; ip: string | null; agente: string | null; em: string }[];
}
export interface Backup { id: string; origem: 'manual' | 'automatico'; tamanho: number; criadoEm: string;
  /** true = na hora da cópia não deu para buscar os dados dos produtos. */
  parcial?: boolean }

// ─── Avisos (sino) ──────────────────────────────────────────
export interface Aviso { id: string; tipo: 'pediu_humano' | 'post_erro' | 'cota'; titulo: string; texto: string; link: string | null; lida: boolean; criadoEm: string }

// ─── Suporte ────────────────────────────────────────────────
export interface RespostaSuporte { resposta: string; transferido: boolean; /** A equipe só recebe se a pessoa deixar um e-mail. */ precisaEmail?: boolean; chamado: string | null; fonte: 'neurabot' | 'faq' }

// ─── Painel da NF ───────────────────────────────────────────
export interface PainelNF {
  geradoEm: string;
  clientes: { total: number; porNivel: Record<'core' | 'essencial' | 'teste' | 'sem_plano' | 'proprietario', number>; porProduto: Record<ProdutoNeura, number> };
  receita: { mrr: number; ano: { receita: number; despesas: number; custoIa: number; lucro: number } };
  serie: { mes: string; receita: number; despesas: number; custoIa: number; lucro: number; creditosIa: number; novosClientes: number }[];
  ia: {
    indisponivel: string | false; cotacaoDolar: number;
    porProdutoNoMes: { produto: ProdutoNeura; clientes: number; creditos: number; chamadas: number; tokens_entrada: number; tokens_saida: number }[];
    maioresDoMes: { user_id: string; nome: string; email: string; creditos: number; chamadas: number; custoCentavos: number }[];
  };
  suporte: Partial<Record<'aberto' | 'respondido' | 'fechado', number>>;
}
export type FiltroClientes = 'todos' | 'teste' | 'plano' | 'teste_acabou';
export interface ClienteNF {
  id: string; nome: string; email: string; emailVerificado: boolean; plano: string; nivel: Nivel; produtos: string[];
  /** Nome do cargo na NF (null = cliente). */
  equipe: string | null;
  testeTerminaEm: string | null; testeUsado: boolean; acesso: boolean; expiraEm: string | null; criadoEm: string; ultimoLogin: string | null;
  /** Quem indicou (link ?de=nome). */
  origem: string | null;
}
export interface PaginaClientes { total: number; pagina: number; porPagina: number; itens: ClienteNF[] }
export interface Despesa { id: string; descricao: string; categoria: string; valor: number; mes: string; recorrente: boolean }
export type TipoChamado = 'ajuda' | 'sugestao' | 'erro';
export interface Chamado { id: string; tipo?: TipoChamado; conversaId: string; email: string | null; resumo: string; status: 'aberto' | 'respondido' | 'fechado'; criadoEm: string; atualizadoEm: string }

export const NOMES_ESCOPO: Record<Escopo, string> = {
  global: 'Todas as IAs', neurabot: 'NeuraBot', neurasheet: 'NeuraSheet', neurawave: 'NeuraWave',
};

/** Pedido de parceria do NeuraPartners (painel da NF). */
export type PortePartner = 'mei' | 'micro' | 'pequena' | 'media' | 'grande';
export interface Parceria {
  id: string; nome: string; empresa: string; porte: PortePartner; sobre: string; motivo: string; oferece: string; recebe: string;
  email: string; telefone: string; redeSocial: string | null; maisSobre: string | null;
  status: 'nova' | 'conversando' | 'aprovada' | 'recusada'; criadoEm: string; atualizadoEm: string;
  /** O que aparece da empresa no NeuraPartners. */
  destaque: { nome: string | null; frase: string | null; site: string | null; logo: string | null; autorizado: boolean; noAr: boolean };
}
/** `logo`: imagem nova, null para tirar, ausente para manter. */
export interface NovoDestaque { nome: string; frase: string; site: string | null; logo?: string | null; autorizado: boolean; noAr: boolean }
export interface ParceiroEmDestaque { id: string; nome: string; frase: string; site: string | null; logo: string | null; nivel: number | null }
export interface PedidoParceria {
  nome: string; empresa: string; porte: PortePartner | ''; sobre: string; motivo: string; oferece: string; recebe: string;
  email: string; telefone: string; redeSocial?: string; maisSobre?: string; website?: string;
}

/** Equipe da NF (aba Equipe do painel, só o dono). */
export interface MembroEquipe { id: string; nome: string; email: string; cargo: Cargo; doisFatores: boolean; ultimoLogin: string | null }
export interface CargoInfo { id: Cargo; nome: string; descricao: string; permissoes: Permissao[]; atribuivel: boolean }
export interface Equipe { membros: MembroEquipe[]; cargos: CargoInfo[]; permissoes: Record<Permissao, string> }

/**
 * Comissão de quem indica clientes. Situação: no prazo de desistência ou com reembolso em aberto (aguardando), a pagar,
 * paga, cancelada (o cliente recebeu o dinheiro de volta) ou devolvida (idem, mas a comissão já tinha sido paga).
 * Valores em centavos.
 */
export interface VendaIndicada {
  id: string; em: string; itens: string; base: number; percentual: number; valor: number;
  situacao: 'aguardando' | 'a_pagar' | 'paga' | 'cancelada' | 'devolvida'; liberaEm: string; pagaEm: string | null;
}
export interface TotaisComissao { aguardando: number; a_pagar: number; paga: number }
export type PapelIndicacao = 'parceiro' | 'colaborador' | 'equipe';
export interface Indicacoes {
  /** `nivel`: 1 a 3, só para parceiro. `clientes`: os que já passaram do prazo de desistência. */
  papel: PapelIndicacao; nivel: number | null; clientes: number; percentual: number | null; codigo: string | null; cadastros: number; totais: TotaisComissao; vendas: VendaIndicada[];
}
/** Uma pessoa na aba Comissões do painel. `ativa: false` = excluiu a conta (sem e-mail). */
export interface PessoaIndica extends TotaisComissao {
  id: string; nome: string; email: string | null; emailConfirmado: boolean; ativa: boolean; papel: PapelIndicacao; nivel: number | null; clientes: number; codigo: string | null;
  percentual: number | null; faixa: { min: number; max: number } | null; cadastros: number; vendas: number; idsAPagar: string[];
}
export interface PainelComissoes { pessoas: PessoaIndica[]; vendas: (VendaIndicada & { quem: string; cliente: string; clienteEmail: string | null })[] }

/** Depoimentos de clientes (página inicial e aba do painel). */
export interface Depoimento { id: string; nomeExibido: string; detalhe: string | null; nota: number; texto: string; em: string }
export interface MeuDepoimento { nomeExibido: string; detalhe: string | null; nota: number; texto: string; status: 'pendente' | 'aprovado' | 'recusado'; atualizadoEm: string }
export interface NovoDepoimento { nomeExibido: string; detalhe?: string; nota: number; texto: string }
export interface DepoimentoModeracao extends Depoimento { email: string; status: MeuDepoimento['status'] }
