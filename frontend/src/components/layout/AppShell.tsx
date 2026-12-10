/**
 * "Casca" comum das páginas da plataforma e das configurações:
 * fundo animado, menu lateral, barra superior, rodapé e transição entre páginas.
 */
import { useEffect, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Menu, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { INTERNO, PLATFORM, SETTINGS } from '../../lib/nav';
import { Button } from '../ui/Button';
import { AccountMenu } from './AccountMenu';
import { CommandPalette } from './CommandPalette';
import { ReadAloud } from './ReadAloud';
import { Sidebar } from './Sidebar';
import { SuporteChat } from './SuporteChat';
import { Rodape } from './Rodape';
import { AvisoEmail } from './AvisoEmail';
import { Tour } from '../tour/Tour';

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <div className="aurora aurora-1" /><div className="aurora aurora-2" /><div className="aurora aurora-3" />
    </div>
  );
}

export function AppShell() {
  const { pathname, hash } = useLocation();
  const outlet = useOutlet();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const section = pathname.startsWith('/conta') ? 'settings' : 'platform';
  const todos = [...PLATFORM, ...SETTINGS, ...INTERNO];
  const produto = pathname.match(/^\/neuramanager\/(neurabot|neurasheet|neurawave)/)?.[1];
  const crumb = todos.find((i) => i.to === pathname)?.label
    ?? (produto ? { neurabot: 'NeuraBot', neurasheet: 'NeuraSheet', neurawave: 'NeuraWave' }[produto] : undefined)
    ?? (pathname === '/neuramanager/neura' ? 'Memória da Neura' : undefined)
    ?? ({ '/termos': 'Termos de Uso', '/privacidade': 'Política de Privacidade' } as Record<string, string>)[pathname]
    ?? (pathname.startsWith('/pagamento') ? 'Pagamento' : pathname.startsWith('/checkout') ? 'Pagamento' : 'Página');

  useEffect(() => {
    setMenuOpen(false);
    if (!hash) { window.scrollTo({ top: 0 }); return; }
    // Espera a página nova aparecer (ela carrega sob demanda) e rola até a seção pedida (ex.: /neurapartners#parceiro)
    let tentativas = 0;
    const t = setInterval(() => {
      const alvo = document.getElementById(hash.slice(1));
      tentativas += 1;
      if (alvo && tentativas >= 4) { clearInterval(t); alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if (tentativas > 40) clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, [pathname, hash]);

  useEffect(() => {
    const ctrl = new AbortController();
    api.health().then(() => setApiOnline(true)).catch(() => setApiOnline(false));
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => { ctrl.abort(); window.removeEventListener('keydown', onKey); };
  }, []);

  return (
    <>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <Backdrop />
      <div className="app">
        <Sidebar section={section} open={menuOpen} apiOnline={apiOnline} />
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
        <div className="main">
          <header className="topbar">
            <Button variant="ghost" icon className="menu-toggle" data-tour="menu" aria-label="Abrir menu" aria-expanded={menuOpen}
              aria-controls="nf-sidebar" onClick={() => setMenuOpen((o) => !o)}><Menu className="icon" /></Button>
            <nav className="crumbs" aria-label="Você está em">
              <span>{section === 'settings' ? 'Configurações' : 'NeuraField'}</span><span aria-hidden>/</span>
              <span aria-current="page">{crumb}</span>
            </nav>
            <button type="button" className="search-trigger" data-tour="busca" onClick={() => setPalette(true)} aria-label="Abrir busca rápida">
              <Search className="icon icon-sm" /><span>Pesquisar na plataforma...</span><span className="kbd">Ctrl K</span>
            </button>
            <div className="topbar-actions">
              {section === 'platform' && <Button variant="ghost" to="/conta/planos" className="hide-sm" style={{ color: 'var(--accent)' }}>Planos</Button>}
              {user ? (
                <>
                  <Button variant="ghost" icon aria-label="Notificações" className="hide-sm"><Bell className="icon" /></Button>
                  <AccountMenu />
                </>
              ) : (
                <>
                  <Button variant="ghost" to="/login">Entrar</Button>
                  <Button to="/cadastro" className="hide-sm">Criar conta</Button>
                </>
              )}
            </div>
          </header>

          <AvisoEmail />
          <AnimatePresence mode="wait" initial={false}>
            <motion.main key={pathname} id="conteudo" tabIndex={-1} className="page"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              {outlet}
            </motion.main>
          </AnimatePresence>

          <Rodape />
        </div>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <ReadAloud />
      <SuporteChat />
      <Tour />
    </>
  );
}
