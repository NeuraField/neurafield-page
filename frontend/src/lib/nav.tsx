/** Abas do menu lateral e do menu da conta. Para criar uma aba nova, adicione aqui e em App.tsx. */
import {
  Accessibility, Brain, ChartLine, CreditCard, KeyRound, LayoutGrid, Link2, Plug, Receipt, Shield, ShoppingBag, SlidersHorizontal, User, Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; sub?: string; requiresProduct?: boolean }

export const PLATFORM: NavItem[] = [
  { to: '/', label: 'NeuraHub', icon: LayoutGrid, sub: 'Início da plataforma' },
  { to: '/neuraplace', label: 'NeuraPlace', icon: ShoppingBag, sub: 'Produtos e serviços' },
  { to: '/neurapartners', label: 'NeuraPartners', icon: Link2, sub: 'Rede de parceiros' },
  { to: '/neuracollaborators', label: 'NeuraCollaborators', icon: Users, sub: 'Equipe NeuraField' },
  { to: '/neuramanager', label: 'NeuraManager', icon: SlidersHorizontal, sub: 'Gerencie seus produtos', requiresProduct: true },
  { to: '/neuramanager/neura', label: 'Neura · IA e memória', icon: Brain, sub: 'Instruções e memória das IAs', requiresProduct: true },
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
  { to: '/conta/planos', label: 'Planos', icon: CreditCard, sub: 'Planos e pacotes' },
  { to: '/conta/api-keys', label: 'API Keys', icon: KeyRound, sub: 'Integração com sites permitidos' },
  { to: '/conta/plugins', label: 'Plugins e extensões', icon: Plug, sub: 'Recursos adicionais do site' },
];
