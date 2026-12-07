/** Tipos dos produtos NeuraFlow (espelham a neura-api — veja neuraflow/infrastructure/docs/neura-api.md). */

export type ProdutoNeura = 'neurabot' | 'neurasheet' | 'neurawave';
export type Rede = 'instagram' | 'tiktok';

/** Cota mensal de IA do cliente (cada um tem a sua). */
export interface UsoIA {
  plano: string | null;
  ilimitado: boolean;
  limite: number | null;
  usado: number;
  restante: number | null;
  percentual: number | null;
  chamadas: number;
  renova_em: string;
}

export const PRODUTOS: { slug: ProdutoNeura; nome: string; descricao: string }[] = [
  { slug: 'neurabot', nome: 'NeuraBot', descricao: 'Atendente com IA no WhatsApp e no Telegram.' },
  { slug: 'neurasheet', nome: 'NeuraSheet', descricao: 'Análise de planilhas e relatórios prontos em Excel.' },
  { slug: 'neurawave', nome: 'NeuraWave', descricao: 'Posts prontos e agendados para Instagram e TikTok.' },
];

// ─── NeuraBot ───────────────────────────────────────────────
export interface ConfigBot {
  nome_negocio: string;
  nome_atendente: string;
  segmento: string;
  tom: string;
  base_conhecimento: string;
  regras: string[];
  contato_humano: string;
}

export interface RespostaChat {
  resposta: string;
  intencao: string;
  transferir_para_humano: boolean;
  motivo_transferencia: string;
  conversa_id: string;
}

export interface Conversa {
  conversa_id: string;
  mensagens: number;
  transferida: boolean;
  ultima_mensagem: string;
  atualizado_em: string;
}

export interface Mensagem { role: 'user' | 'assistant'; content: string; transferir: boolean; criado_em: string }

export interface Canal {
  id: string;
  tipo: 'telegram' | 'whatsapp' | 'instagram' | 'tiktok';
  externo_id: string;
  nome: string;
  criado_em: string;
}

export interface OpcoesConexao {
  telegram: boolean;
  instagram: boolean;
  tiktok: boolean;
  whatsapp: { disponivel: boolean; app_id: string; config_id: string };
}

// ─── NeuraSheet ─────────────────────────────────────────────
export interface PerfilColuna {
  nome: string;
  tipo: 'numero' | 'texto' | 'data' | 'booleano';
  vazios: number;
  unicos: number;
  exemplos: string[];
  problemas: string[];
  estatisticas?: Record<string, number | string | null>;
}

export interface Insights {
  resumo: string;
  destaques: string[];
  problemas_qualidade: string[];
  sugestoes: string[];
  resposta_pergunta: string;
}

export interface AnaliseSheet {
  arquivo: string;
  duplicados: { total_linhas: number; duplicadas: number; unicas: number };
  perfil: { linhas: number; colunas: number; por_coluna: PerfilColuna[]; problemas: string[] };
  insights: Insights | null;
}

export interface PrefsSheet {
  usar_ia: boolean;
  aparar_textos: boolean;
  padronizar_datas: boolean;
  remover_duplicados: boolean;
}

// ─── NeuraWave ──────────────────────────────────────────────
export interface Briefing {
  negocio: string;
  segmento: string;
  publico: string;
  objetivo: string;
  tom: string;
  redes: Rede[];
  quantidade: number;
  tema: string;
  evitar: string;
}

export interface PostGerado {
  rede: Rede;
  formato: string;
  titulo: string;
  gancho: string;
  legenda: string;
  hashtags: string[];
  roteiro: string[];
  ideia_visual: string;
  chamada_para_acao: string;
  melhor_horario: string;
}

export interface PlanoConteudo { estrategia: string; posts: PostGerado[] }

export interface NovoPost {
  rede: Rede;
  legenda: string;
  hashtags: string[];
  midia_url: string;
  tipo_midia: 'imagem' | 'video';
  agendado_para: string;
  ocultar_comentarios?: boolean;
  liberar_com?: number | null;
}

export type StatusPost = 'agendado' | 'publicando' | 'processando' | 'publicado' | 'erro' | 'cancelado';

export interface PostAgendado {
  id: string;
  rede: Rede;
  legenda: string;
  midia_url: string;
  tipo_midia: 'imagem' | 'video';
  agendado_para: string;
  status: StatusPost;
  erro: string;
  publicado_em: string | null;
}

export interface Metricas {
  visualizacoes?: number;
  alcance?: number;
  curtidas?: number;
  comentarios?: number;
  compartilhamentos?: number;
  salvos?: number;
  interacoes?: number;
  link?: string;
}

export interface PostDesempenho {
  id: string;
  rede: Rede;
  legenda: string;
  tipo_midia: 'imagem' | 'video';
  publicado_em: string | null;
  metricas: Metricas;
  engajamento: number | null;
  metricas_em: string | null;
  erro: string;
  comentarios: 'abertos' | 'ocultos';
  liberar_com: number | null;
}

export interface Aprendizados {
  resumo: string;
  o_que_funciona: string[];
  o_que_evitar: string[];
  temas_recomendados: string[];
  formatos_recomendados: string[];
  melhores_horarios: string[];
  estrategia_instagram: string[];
  estrategia_tiktok: string[];
  proximos_passos: string[];
}

export interface Desempenho {
  posts: PostDesempenho[];
  totais: { visualizacoes: number; curtidas: number; comentarios: number; compartilhamentos: number; salvos: number;
    engajamento_medio: number | null };
  aprendizados: Aprendizados | null;
}
