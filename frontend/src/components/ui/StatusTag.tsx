import type { OrderStatus } from '../../lib/types';

const MAP: Record<OrderStatus, [string, string]> = {
  pago: ['Pago', 'tag-green'],
  pendente: ['Aguardando pagamento', 'tag-warn'],
  em_analise: ['Em análise', 'tag-purple'],
  recusado: ['Recusado', 'tag-danger'],
  cancelado: ['Cancelado', 'tag-muted'],
  reembolsado: ['Reembolsado', 'tag-muted'],
};

export function StatusTag({ status }: { status: OrderStatus }) {
  const [label, cls] = MAP[status] || [status, 'tag-muted'];
  return <span className={`tag tag-dot ${cls}`}>{label}</span>;
}
