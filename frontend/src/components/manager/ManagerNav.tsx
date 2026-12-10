/**
 * Abas do NeuraManager: visão geral, os três produtos e a memória da Neura.
 * Aparece no topo de todas as telas do NeuraManager, para tudo ficar num lugar só.
 */
import { NavLink } from 'react-router-dom';
import { BarChart3, Bot, Brain, LayoutDashboard, Megaphone, type LucideIcon } from 'lucide-react';

const ABAS: [string, string, LucideIcon][] = [
  ['/neuramanager', 'Visão geral', LayoutDashboard],
  ['/neuramanager/neurabot', 'NeuraBot', Bot],
  ['/neuramanager/neurasheet', 'NeuraSheet', BarChart3],
  ['/neuramanager/neurawave', 'NeuraWave', Megaphone],
  ['/neuramanager/neura', 'Memória da Neura', Brain],
];

export function ManagerNav() {
  return (
    <nav className="manager-nav" aria-label="Seções do NeuraManager">
      {ABAS.map(([to, label, Icone]) => (
        <NavLink key={to} to={to} end className={({ isActive }) => `manager-nav-item${isActive ? ' is-ativo' : ''}`}>
          <Icone className="icon icon-sm" aria-hidden />{label}
        </NavLink>
      ))}
    </nav>
  );
}
