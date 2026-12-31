/** Abas do menu lateral e do menu da conta. Para criar uma aba nova, adicione aqui e em App.tsx. */
import {
  Accessibility, ChartLine, CreditCard, LayoutGrid, Link2, Receipt, Shield, ShoppingBag, SlidersHorizontal, User, Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; sub?: string; requiresProduct?: boolean }

export const PLATFORM: NavItem[] = [
  { to: '/', label: 'NeuraHub', icon: LayoutGrid, sub: 'Início' },
  { to: '/neuraplace', label: 'NeuraPlace', icon: ShoppingBag, sub: 'Produtos à venda' },
  { to: '/planos', label: 'Planos', icon: CreditCard, sub: 'Compare os preços' },
  { to: '/neurapartners', label: 'NeuraPartners', icon: Link2, sub: 'Seja um parceiro' },
  { to: '/neuracollaborators', label: 'NeuraCollaborators', icon: Users, sub: 'Indique e receba comissão' },
  { to: '/neuramanager', label: 'NeuraManager', icon: SlidersHorizontal, sub: 'O painel do que você usa', requiresProduct: true },
];

/** As abas na ordem que a pessoa escolheu. Aba que ela ainda não ordenou (ou que não existe mais) não atrapalha: segue o padrão. */
export function abasNaOrdem(ordem: string[]): NavItem[] {
  const escolhidas = (Array.isArray(ordem) ? ordem : []).flatMap((to) => PLATFORM.find((i) => i.to === to) ?? []);
  return [...new Set([...escolhidas, ...PLATFORM])];
}

/** Só aparece para administradores (role "admin"). */
export const INTERNO: NavItem[] = [
  { to: '/nf-painel', label: 'Painel da NF', icon: ChartLine, sub: 'Clientes, receita, despesas e IA' },
];

export const SETTINGS: NavItem[] = [
  { to: '/conta/perfil', label: 'Minha conta', icon: User, sub: 'Perfil, foto e senha' },
  { to: '/conta/acessibilidade', label: 'Acessibilidade e aparência', icon: Accessibility, sub: 'Fonte, cores e leitura em voz alta' },
  { to: '/conta/seguranca', label: 'Privacidade e segurança', icon: Shield, sub: '2FA, chaves de acesso e dados' },
  { to: '/conta/pedidos', label: 'Pedidos e pagamentos', icon: Receipt, sub: 'Compras e status de pagamento' },
];
