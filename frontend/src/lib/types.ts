export type Theme = 'dark' | 'light' | 'contrast';
export type FontChoice = 'dm' | 'atkinson' | 'lexend';

export interface Preferences {
  fontSize: 14 | 15 | 18 | 21;
  theme: Theme;
  accent: string;
  font: FontChoice;
  readAloud: boolean;
  reduceMotion: boolean;
  underlineLinks: boolean;
  sounds: boolean;
  /** Endereços das abas do menu na ordem que a pessoa escolheu (vazio = a ordem padrão, de lib/nav.tsx). */
  menuOrdem: string[];
}

export type Cargo = 'dono' | 'admin' | 'suporte' | 'membro' | 'parceiro' | 'colaborador';
export type Permissao = 'financeiro' | 'suporte' | 'parceiros' | 'catalogo' | 'usuarios' | 'equipe';

export interface User {
  id: string;
  nome: string;
  email: string;
  foto?: string | null;
  role: 'user' | 'moderator' | 'admin';
  emailVerificado: boolean;
  /** Conta da NF que ainda precisa confirmar o e-mail para liberar o cargo e os produtos. */
  confirmarParaLiberar?: boolean;
  plano: string;
  planoExpiraEm?: string | null;
  produtos: string[];
  /** Nível que vale para limites: essencial (plano ou produto avulso), core ou proprietario. */
  nivel?: 'essencial' | 'core' | 'proprietario' | null;
  temAcessoManager: boolean;
  /** Conta da própria NeuraField (OWNER_EMAILS ou equipe): todos os produtos de graça. */
  proprietario?: boolean;
  /** Cargo na NF (equipe, parceiro ou colaborador) e as permissões do painel que ele libera (null = cliente). */
  equipe?: { cargo: Cargo; nome: string; daEquipe: boolean; permissoes: Permissao[] } | null;
  /** Teste grátis do Core em andamento (null quando não há). */
  teste?: { expiraEm: string } | null;
  /** A conta já usou o teste grátis. */
  testeUsado?: boolean;
  preferencias: Partial<Preferences>;
  twoFactorAtivo: boolean;
}

export interface Plan {
  id: string;
  slug: string;
  nome: string;
  descricao: string;
  precoMensal: number;  // centavos
  precoAnual: number;   // centavos
  recursos: string[];
  destaque: boolean;
}

export type Categoria = 'software' | 'servico' | 'pacote' | 'integracao';

export interface Product {
  id: string;
  slug: string;
  nome: string;
  descricao: string;
  categoria: Categoria;
  preco: number;        // centavos
  recorrencia: 'mensal' | 'anual' | 'unico';
  destaque: boolean;
}

/** Campos editáveis pelo administrador. */
export type ProductInput = Pick<Product, 'nome' | 'descricao' | 'categoria' | 'preco' | 'recorrencia' | 'destaque'>;
export type PlanInput = Pick<Plan, 'nome' | 'descricao' | 'precoMensal' | 'precoAnual' | 'recursos' | 'destaque'>;

export type OrderStatus = 'pendente' | 'pago' | 'em_analise' | 'recusado' | 'cancelado' | 'reembolsado';

/** Conta que o NeuraBot / a NeuraWave vai gerenciar (informada na compra, sem chave de API). */
export type RedeGerenciada = 'whatsapp' | 'telegram' | 'instagram' | 'tiktok';
export interface Ativacao { usuario: string; email: string; redes: RedeGerenciada[] }

export interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  /** Soma dos itens antes do desconto de primeira compra */
  subtotal: number;
  desconto: number;
  /** true = assinatura: cobrada automaticamente no cartão a cada ciclo */
  recorrente: boolean;
  moeda: string;
  checkoutUrl: string | null;
  /** Preferência do Mercado Pago (habilita "pagar com a conta Mercado Pago" no formulário) */
  preferenceId: string | null;
  pagoEm: string | null;
  criadoEm: string;
  itens: { tipo: 'plano' | 'produto'; descricao: string; ciclo: string | null; quantidade: number; precoUnit: number;
    ativacao: Ativacao | null }[];
}

export type CartItem =
  | { tipo: 'plano'; slug: string; ciclo: 'mensal' | 'anual' }
  | { tipo: 'produto'; slug: string; quantidade?: number; ativacao?: Ativacao };

/** O que o checkout do site pode oferecer (GET /pagamentos/config). */
export interface PagamentoConfig { publicKey: string | null; configurado: boolean; simulado: boolean; descontoPrimeiraCompra: number }

/** Assinatura: produto mensal ou plano cobrado automaticamente no cartão. */
export interface Assinatura {
  id: string;
  status: 'pendente' | 'ativa' | 'pausada' | 'cancelada';
  ciclo: 'mensal' | 'anual';
  descricao: string;
  valor: number;
  proximaCobranca: string | null;
  canceladaEm: string | null;
  criadaEm: string;
}

/** Resultado de um pagamento feito no formulário do site. */
export interface Pagamento {
  id: string;
  status: string;            // approved | pending | in_process | rejected ...
  statusDetalhe: string;
  metodo: string;
  pix: { qrCode: string; qrCodeBase64: string; link: string } | null;
  boletoUrl: string | null;
}

/** Configuração de cada produto no NeuraManager (aba Personalizar e Acessibilidade). */
export interface ConfigProduto {
  notificacoes?: { email?: boolean; resumoSemanal?: boolean; alertas?: boolean };
  personalizacao?: { apelido?: string; cor?: string; densidade?: 'confortavel' | 'compacta'; periodoMetricas?: 7 | 30 | 90 };
  acessibilidade?: { textoMaior?: boolean; altoContraste?: boolean; reduzirAnimacoes?: boolean; leituraSimples?: boolean;
    descreverGraficos?: boolean };
}
export interface ProdutoSettings { ativacao: Ativacao | null; config: ConfigProduto; atualizadoEm: string | null }
