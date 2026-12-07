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
}

export interface User {
  id: string;
  nome: string;
  email: string;
  foto?: string | null;
  role: 'user' | 'moderator' | 'admin';
  emailVerificado: boolean;
  plano: string;
  planoExpiraEm?: string | null;
  produtos: string[];
  temAcessoManager: boolean;
  /** Conta da própria NeuraField: plano máximo e todos os produtos. */
  proprietario?: boolean;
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

export interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  moeda: string;
  checkoutUrl: string | null;
  pagoEm: string | null;
  criadoEm: string;
  itens: { tipo: 'plano' | 'produto'; descricao: string; ciclo: string | null; quantidade: number; precoUnit: number }[];
}

export type CartItem =
  | { tipo: 'plano'; slug: string; ciclo: 'mensal' | 'anual' }
  | { tipo: 'produto'; slug: string; quantidade?: number };
