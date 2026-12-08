import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, LogOut, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../lib/format';
import { abrirTour } from '../tour/Tour';
import { SETTINGS } from '../../lib/nav';
import type { User } from '../../lib/types';

export function Avatar({ user, className = '' }: { user: Pick<User, 'nome' | 'foto'>; className?: string }) {
  return user.foto
    ? <span className={`avatar ${className}`} style={{ backgroundImage: `url("${user.foto}")` }} aria-hidden />
    : <span className={`avatar ${className}`} aria-hidden>{initials(user.nome)}</span>;
}

export function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  if (!user) return null;

  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || [])];
  const onKey = (e: React.KeyboardEvent) => {
    const list = items(); const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
  };

  return (
    <div className="account" ref={root} onKeyDown={onKey}>
      <button ref={btn} type="button" className="account-btn" data-tour="conta" aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setTimeout(() => items()[0]?.focus(), 30); } }}>
        <Avatar user={user} />
        <span className="btn-label">{user.nome.split(' ')[0]}</span>
        <ChevronDown className="icon icon-sm chev" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="popover" role="menu" aria-label="Conta"
            initial={{ opacity: 0, scale: 0.96, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}>
            <div className="account-head">
              <Avatar user={user} className="avatar-lg" />
              <div style={{ minWidth: 0 }}><strong>{user.nome}</strong><small>{user.email}</small></div>
            </div>
            <div className="menu-divider" />
            {SETTINGS.map((s) => {
              const Icon = s.icon;
              return (
                <Link key={s.to} to={s.to} className="menu-item" role="menuitem" onClick={() => setOpen(false)}>
                  <span className="mi-icon"><Icon className="icon" /></span>
                  <span><strong>{s.label}</strong><small>{s.sub}</small></span>
                </Link>
              );
            })}
            <div className="menu-divider" />
            <button type="button" className="menu-item" role="menuitem" onClick={() => { setOpen(false); abrirTour(); }}>
              <span className="mi-icon"><Compass className="icon" /></span>
              <span><strong>Ver o tour de novo</strong><small>Mostra onde fica cada coisa</small></span>
            </button>
            <div className="menu-divider" />
            <button type="button" className="menu-item danger" role="menuitem"
              onClick={() => { setOpen(false); logout(); navigate('/'); }}>
              <span className="mi-icon"><LogOut className="icon" /></span>Sair
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
