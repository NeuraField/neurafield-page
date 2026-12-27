/** Pagamentos: o que a API de pedidos devolve além do básico de types.ts, e os textos usados em mais de uma tela. */
import type { Assinatura, CartItem, Order } from './types';

/** automatica = assinatura no cartão. avulsa = só este período (Pix, boleto ou cartão), sem renovar sozinho. */
export type Renovacao = 'automatica' | 'avulsa';

export interface Pedido extends Order {
  /** Cartão aceito: falta o Mercado Pago fazer a 1ª cobrança (pode levar até 1 hora). */
  cobrando: boolean;
  /** Motivo da recusa (código do Mercado Pago, ver motivoRecusa). null = não foi recusado. */
  recusa: string | null;
  /** Até quando dá para desistir e receber o dinheiro de volta (null = não dá mais). */
  desistirAte: string | null;
  /** Já pediu o reembolso. */
  desistencia: boolean;
  itens: (Order['itens'][number] & { slug: string })[];
}

export interface AssinaturaConta extends Assinatura {
  /** A 1ª cobrança não passou. */
  recusada: boolean;
  /** O período pago acabou e a renovação ainda não entrou. */
  atrasada: boolean;
  /** Pedido da 1ª cobrança. */
  pedidoId: string;
  plano: string | null;
  produto: string | null;
  acessoAte: string | null;
}

/** Resumo antes de comprar: valores e o que muda na conta. `bloqueio` = pagaria duas vezes pela mesma coisa. */
export interface Previa { subtotal: number; percentual: number; desconto: number; total: number; bloqueio: string | null; avisos: string[] }

/** Endereço do checkout para um item do catálogo. */
export function urlCheckout(item: CartItem, renovacao?: Renovacao) {
  const q = item.tipo === 'plano'
    ? new URLSearchParams({ plano: item.slug, ciclo: item.ciclo })
    : new URLSearchParams({ produto: item.slug, ...(item.quantidade && item.quantidade > 1 ? { qtd: String(item.quantidade) } : {}) });
  if (renovacao === 'avulsa') q.set('renovacao', renovacao);
  return `/checkout?${q}`;
}

/** O mesmo item deste pedido, para comprar de novo ou pagar de outro jeito. */
export function urlRefazer(pedido: Pedido, renovacao: Renovacao = pedido.recorrente ? 'automatica' : 'avulsa') {
  const i = pedido.itens[0];
  if (!i?.slug) return '/neuraplace';
  return urlCheckout(i.tipo === 'plano' ? { tipo: 'plano', slug: i.slug, ciclo: i.ciclo === 'anual' ? 'anual' : 'mensal' }
    : { tipo: 'produto', slug: i.slug, quantidade: i.quantidade }, renovacao);
}

export const TEXTO_COBRANDO = 'Seu cartão foi aceito e o Mercado Pago está fazendo a primeira cobrança. Costuma ser rápido, mas pode levar até 1 hora. '
  + 'Você pode fechar esta página: quando a cobrança passar, liberamos seu acesso e avisamos por e-mail.';
