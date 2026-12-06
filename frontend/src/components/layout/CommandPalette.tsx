/** Busca rápida (Ctrl+K / ⌘K): encontra páginas e configurações da plataforma. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Search } from 'lucide-react';
import { PLATFORM, SETTINGS, type NavItem } from '../../lib/nav';

const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Plataforma', items: PLATFORM },
  { title: 'Configurações', items: SETTINGS },
];

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const results = useMemo(() => GROUPS.map((g) => ({
    ...g, items: g.items.filter((i) => !q || norm(`${i.label} ${i.sub}`).includes(norm(q))),
  })).filter((g) => g.items.length), [q]);
  const flat = results.flatMap((g) => g.items);

  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 20); } }, [open]);
  useEffect(() => setSel(0), [q]);

  const go = (item?: NavItem) => { if (!item) return; onClose(); navigate(item.to); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, flat.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); go(flat[sel]); }
  };

  let idx = -1;
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <motion.div className="modal" role="dialog" aria-modal="true" aria-label="Busca rápida" onKeyDown={onKey}
            initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
            <div className="palette-input">
              <Search className="icon" aria-hidden />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar páginas e configurações..."
                aria-label="Buscar" role="combobox" aria-expanded="true" aria-controls="palette-list" />
              <span className="kbd">Esc</span>
            </div>
            <div className="palette-list" id="palette-list" role="listbox">
              {!flat.length && <div className="palette-empty">Nada encontrado para “{q}”.</div>}
              {results.map((g) => (
                <div key={g.title}>
                  <div className="palette-group">{g.title}</div>
                  {g.items.map((item) => {
                    idx++;
                    const i = idx;
                    const Icon = item.icon;
                    return (
                      <button key={item.to} type="button" className="palette-item" role="option" aria-selected={i === sel}
                        onMouseEnter={() => setSel(i)} onClick={() => go(item)}>
                        <Icon className="icon" aria-hidden /><span>{item.label}</span><small>{item.sub}</small>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="palette-foot"><span><span className="kbd">↑</span> <span className="kbd">↓</span> navegar</span>
              <span><span className="kbd"><CornerDownLeft className="icon" style={{ width: 11, height: 11 }} /></span> abrir</span></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
