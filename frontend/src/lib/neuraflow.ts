/** Tipos dos produtos NeuraFlow (espelham a neura-api — veja neuraflow/infrastructure/docs/neura-api.md). */

export type ProdutoNeura = 'neurabot' | 'neurasheet' | 'neurawave';
export type Rede = 'instagram' | 'tiktok';

/** Cota mensal de IA do cliente (cada um tem a sua). */
export interface UsoIA {
  plano: string | null;
  nivel?: 'essencial' | 'core' | 'proprietario' | null;
  /** Cota de cada produto (cada um tem a sua no plano). */
  produtos?: Record<ProdutoNeura, Omit<UsoIA, 'plano' | 'renova_em' | 'produtos' | 'nivel'>>;
  ilimitado: boolean;
  limite: number | null;
  usado: number;
  restante: number | null;
  percentual: number | null;
  chamadas: number;
  renova_em: string;
}

export interface InfoProduto {
  slug: ProdutoNeura;
  nome: string;
  descricao: string;
  /** O que o produto faz, em frases curtas (NeuraPlace e checkout). */
  faz: string[];
  /** Redes em que o produto atua. Vazio = usado direto no NeuraManager (sem conta gerenciada). */
  redes: { id: 'whatsapp' | 'telegram' | 'instagram' | 'tiktok'; nome: string }[];
}

export const PRODUTOS: InfoProduto[] = [
  {
    slug: 'neurabot', nome: 'NeuraBot', descricao: 'Atendente que responde seus clientes no seu site e no Telegram.',
    faz: [
      'Responde dúvidas a qualquer hora com o que você ensinar: horários, preços, regras',
      'Passa a conversa para você quando o cliente pede uma pessoa',
      'Guarda o histórico de todas as conversas',
    ],
    redes: [{ id: 'whatsapp', nome: 'WhatsApp' }, { id: 'telegram', nome: 'Telegram' }],
  },
  {
    slug: 'neurasheet', nome: 'NeuraSheet', descricao: 'Envie uma planilha e receba a análise e um relatório em Excel.',
    faz: [
      'Aponta vazios, duplicados e datas em formatos diferentes',
      'Organiza os dados e gera um relatório .xlsx pronto',
      'Responde perguntas sobre a planilha em português',
    ],
    redes: [],
  },
  {
    slug: 'neurawave', nome: 'NeuraWave', descricao: 'Imagens e carrosséis com legenda e hashtags, prontos para revisar.',
    faz: [
      'Cria imagens e carrosséis com a cor da sua marca, com legenda e hashtags',
      'Organiza os posts numa agenda, para você baixar, copiar e publicar',
      'Quando a Meta e o TikTok liberarem: publica sozinha e aprende com os resultados',
    ],
    redes: [{ id: 'instagram', nome: 'Instagram' }, { id: 'tiktok', nome: 'TikTok' }],
  },
];

export const infoProduto = (slug: string) => PRODUTOS.find((p) => p.slug === slug);

/** Métricas de uso de um produto (GET /neuraflow/metricas/:produto). */
export interface MetricasProduto {
  produto: ProdutoNeura;
  dias: number;
  totais: Record<string, number | null>;
  por_canal: Record<string, number>;
  serie: { dia: string; total: number }[];
  serie_rotulo: string;
}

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

/** Chat no site do cliente (GET/PUT /neuraflow/bot/widget). `chave` é pública: aparece no código do site dele. */
export interface ConfigWidget { chave: string | null; ativo: boolean; dominios: string[]; cor: string; saudacao: string }

export interface RespostaChat {
  resposta: string;
  intencao: string;
  transferir_para_humano: boolean;
  motivo_transferencia: string;
  conversa_id: string;
}

/** Quem está atendendo: o bot, ninguém ainda (o cliente pediu uma pessoa) ou o dono, pelo painel. */
export interface SituacaoConversa {
  conversa_id: string;
  canal: 'site' | 'widget' | 'telegram' | 'whatsapp';
  nome: string;
  /** Número do WhatsApp ou @usuario do Telegram. */
  contato: string;
  status: 'bot' | 'esperando' | 'humano';
  /** O próximo passo é do dono. */
  esperando: boolean;
  /** Até quando o bot fica quieto nesta conversa. */
  pausado_ate: string | null;
}

export interface Conversa extends SituacaoConversa {
  mensagens: number;
  transferida: boolean;
  ultima_mensagem: string;
  atualizado_em: string;
}

/** `impedimento`: por que não dá para responder pelo painel (vazio quando dá). */
export interface ConversaAberta extends SituacaoConversa { mensagens: Mensagem[]; impedimento: string; contato_humano?: string }

/** user = cliente, assistant = IA, humano = o dono pelo painel, aviso = texto pronto do sistema. */
export interface Mensagem { role: 'user' | 'assistant' | 'humano' | 'aviso'; content: string; transferir: boolean; criado_em: string }

export interface Canal {
  id: string;
  tipo: 'telegram' | 'whatsapp' | 'instagram' | 'tiktok';
  externo_id: string;
  nome: string;
  criado_em: string;
  /** Conta a mais para o plano de hoje: fica guardada, mas parada. */
  fora_do_plano?: boolean;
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
export type OpcoesOrganizar = Omit<PrefsSheet, 'usar_ia'>;

// ─── NeuraWave ──────────────────────────────────────────────
export interface Briefing {
  negocio: string;
  segmento: string;
  publico: string;
  objetivo: string;
  tom: string;
  redes: Rede[];
  formato: FormatoPost;
  quantidade: number;
  tema: string;
  evitar: string;
}

/** Vídeo ainda não existe: na tela aparece como "em breve". */
export type FormatoPost = 'imagem' | 'carrossel';
export interface SlidePost { titulo: string; texto: string }

export interface PostGerado {
  rede: Rede;
  formato: string;
  titulo: string;
  gancho: string;
  legenda: string;
  hashtags: string[];
  /** Texto das artes: 1 na imagem, várias no carrossel. Falta nos posts guardados antes dos formatos. */
  slides?: SlidePost[];
  ideia_visual: string;
  chamada_para_acao: string;
  melhor_horario: string;
}

export interface PlanoConteudo { estrategia: string; posts: PostGerado[] }

export interface NovoPost {
  rede: Rede;
  legenda: string;
  /** O cliente viu que a legenda tem um [marcador] e quer publicar assim. */
  legenda_conferida?: boolean;
  hashtags: string[];
  midia_url: string;
  tipo_midia: 'imagem' | 'video';
  agendado_para: string;
  ocultar_comentarios?: boolean;
  liberar_com?: number | null;
  /** Obrigatório no TikTok: o que o cliente escolheu na tela de postar. */
  tiktok?: OpcoesTikTok | null;
}

export type PrivacidadeTikTok = 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'FOLLOWER_OF_CREATOR' | 'SELF_ONLY';
export interface OpcoesTikTok {
  privacidade: PrivacidadeTikTok | '';
  comentarios: boolean; dueto: boolean; costura: boolean;
  divulgar: boolean; marca_propria: boolean; patrocinado: boolean;
}
/** A conta do TikTok e o que ela permite agora (consultado antes de mostrar a tela, regra do TikTok). */
export interface CriadorTikTok {
  apelido: string; usuario: string; foto: string; privacidades: PrivacidadeTikTok[];
  comentarios_desligados: boolean; dueto_desligado: boolean; costura_desligada: boolean; max_segundos: number;
}

/** Envio de imagem/vídeo direto para o armazenamento da NF (link assinado, vale 15 min). */
export interface EnvioMidia { url_envio: string; cabecalhos: Record<string, string>; url_publica: string; tipo_midia: 'imagem' | 'video' }
export interface StatusEnvioMidia { disponivel: boolean; max_mb: { imagem: number; video: number }; tipos: string[] }

export type StatusPost = 'agendado' | 'publicando' | 'processando' | 'publicado' | 'atrasado' | 'erro' | 'cancelado';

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
