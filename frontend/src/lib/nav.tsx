/** Abas do menu lateral e do menu da conta. Para criar uma aba nova, adicione aqui e em App.tsx. */
import {
  Accessibility, ChartLine, CreditCard, LayoutGrid, Link2, Receipt, Shield, ShoppingBag, SlidersHorizontal, User, Users, Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; sub?: string; requiresProduct?: boolean }

export const PLATFORM: NavItem[] = [
  { to: '/', label: 'NeuraHub', icon: LayoutGrid, sub: 'Início' },
  { to: '/neuraplace', label: 'NeuraPlace', icon: ShoppingBag, sub: 'Produtos à venda' },
  { to: '/planos', label: 'Planos', icon: CreditCard, sub: 'Compare os preços' },
  { to: '/neuramanager', label: 'NeuraManager', icon: SlidersHorizontal, sub: 'O painel do que você usa', requiresProduct: true },
  { to: '/servicos', label: 'Serviços', icon: Wrench, sub: 'A gente configura para você' },
  { to: '/neurapartners', label: 'NeuraPartners', icon: Link2, sub: 'Seja um parceiro' },
  { to: '/neuracollaborators', label: 'NeuraCollaborators', icon: Users, sub: 'Trabalhe com a gente' },
];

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
