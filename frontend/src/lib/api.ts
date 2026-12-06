/**
 * Cliente HTTP único para conversar com o backend.
 * Todas as telas usam `api.*` em vez de fetch direto: o token JWT vai automático
 * e os erros chegam como ApiError com a mensagem em português vinda da API.
 */
import { config } from './config';
import type { CartItem, Order, Plan, PlanInput, Preferences, Product, ProductInput, User } from './types';

export class ApiError extends Error {
  constructor(message: string, public status: number, public campo?: string) { super(message); }
  /** true quando o backend não respondeu (fora do ar, sem internet, CORS...). */
  get offline() { return this.status === 0; }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setToken = (t: string | null) => { token = t; };
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(config.API_URL + path, {
      method,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua internet ou tente em instantes.', 0);
  }

  let data: any = {};
  try { data = await res.json(); } catch { /* resposta sem corpo */ }

  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(data.erro || 'Erro de comunicação com o servidor.', res.status, data.campo);
  }
  return data as T;
}

type Sessao = { token: string; usuario: User };

export const api = {
  health: () => request<{ status: string; banco: string }>('GET', '/health'),

  auth: {
    login: (email: string, senha: string) => request<Sessao>('POST', '/auth/login', { email, senha }),
    cadastro: (nome: string, email: string, senha: string) => request<Sessao>('POST', '/auth/cadastro', { nome, email, senha }),
    recuperar: (email: string) => request<{ mensagem: string }>('POST', '/auth/recuperar-senha', { email }),
    redefinir: (tokenReset: string, senha: string) => request<{ mensagem: string }>('POST', '/auth/redefinir-senha', { token: tokenReset, senha }),
  },

  usuario: {
    perfil: () => request<{ usuario: User }>('GET', '/usuarios/perfil'),
    atualizar: (d: { nome?: string; email?: string }) => request<{ usuario: User }>('PATCH', '/usuarios/perfil', d),
    trocarSenha: (atual: string, nova: string) => request<{ mensagem: string }>('PUT', '/usuarios/senha', { atual, nova }),
    preferencias: (p: Partial<Preferences>) => request<{ preferencias: Partial<Preferences> }>('PUT', '/usuarios/preferencias', p),
  },

  catalogo: {
    planos: (signal?: AbortSignal) => request<{ planos: Plan[] }>('GET', '/planos', undefined, signal),
    produtos: (avulsos: boolean, signal?: AbortSignal) =>
      request<{ produtos: Product[] }>('GET', `/produtos?avulsos=${avulsos}`, undefined, signal),
  },

  /** Só para administradores (e-mails em ADMIN_EMAILS no backend). */
  admin: {
    criarProduto: (d: ProductInput) => request<{ produto: Product }>('POST', '/produtos', d),
    editarProduto: (slug: string, d: Partial<ProductInput>) => request<{ produto: Product }>('PATCH', `/produtos/${slug}`, d),
    excluirProduto: (slug: string) => request<void>('DELETE', `/produtos/${slug}`),
    criarPlano: (d: PlanInput) => request<{ plano: Plan }>('POST', '/planos', d),
    editarPlano: (slug: string, d: Partial<PlanInput>) => request<{ plano: Plan }>('PATCH', `/planos/${slug}`, d),
    excluirPlano: (slug: string) => request<void>('DELETE', `/planos/${slug}`),
  },

  pedidos: {
    checkout: (itens: CartItem[]) => request<{ pedido: Order; checkoutUrl: string }>('POST', '/pedidos/checkout', { itens }),
    listar: () => request<{ pedidos: Order[] }>('GET', '/pedidos'),
    detalhe: (id: string, paymentId?: string | null) =>
      request<{ pedido: Order }>('GET', `/pedidos/${id}${paymentId ? `?payment_id=${encodeURIComponent(paymentId)}` : ''}`),
  },

  manager: {
    resumo: () => request<{
      plano: { slug: string; expiraEm: string | null };
      estatisticas: { produtosAtivos: number; apiKeys: number; pedidos: number };
      produtos: { slug: string; nome: string; categoria: string; status: string; expiraEm: string | null; desde: string }[];
      atividade: { pedidoId: string; status: string; total: number; data: string }[];
    }>('GET', '/manager/resumo'),
  },
};
