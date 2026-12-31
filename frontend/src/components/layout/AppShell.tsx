/**
 * "Casca" comum das páginas da plataforma e das configurações:
 * menu lateral, barra superior, rodapé e transição entre páginas.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { INTERNO, PLATFORM, SETTINGS } from '../../lib/nav';
import { Button } from '../ui/Button';
import { AccountMenu } from './AccountMenu';
import { CommandPalette } from './CommandPalette';
import { ReadAloud } from './ReadAloud';
import { Brand, Sidebar } from './Sidebar';
import { SuporteChat } from './SuporteChat';
import { Rodape } from './Rodape';
import { AvisoEmail } from './AvisoEmail';
import { Tour } from '../tour/Tour';
import { useTituloDaPagina } from '../../lib/titulos';
import { Sino } from './Sino';

export function AppShell() {
  const { pathname, hash } = useLocation();
  const outlet = useOutlet();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const botaoMenu = useRef<HTMLButtonElement>(null);
  const primeiraPagina = useRef(true);
  useTituloDaPagina();

  // Página nova na tela: o foco vai para ela (quem usa teclado ou leitor de tela não volta para o começo do site)
  const focarPagina = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    if (!primeiraPagina.current && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    primeiraPagina.current = false;
  }, []);

  const section = pathname.startsWith('/conta') ? 'settings' : 'platform';
  const todos = [...PLATFORM, ...SETTINGS, ...INTERNO];
  const produto = pathname.match(/^\/neuramanager\/(neurabot|neurasheet|neurawave)/)?.[1];
  const crumb = todos.find((i) => i.to === pathname)?.label
    ?? (produto ? { neurabot: 'NeuraBot', neurasheet: 'NeuraSheet', neurawave: 'NeuraWave' }[produto] : undefined)
    ?? (pathname === '/neuramanager/neura' ? 'Memória da Neura' : undefined)
    ?? ({ '/termos': 'Termos de Uso', '/privacidade': 'Política de Privacidade', '/sobre': 'Sobre a NF', '/neurabot': 'NeuraBot', '/neurasheet': 'NeuraSheet', '/neurawave': 'NeuraWave' } as Record<string, string>)[pathname]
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
    api.health().then((r) => setApiOnline(r.status === 'online')).catch(() => setApiOnline(false));
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => { ctrl.abort(); window.removeEventListener('keydown', onKey); };
  }, []);

  // Menu do celular: ao abrir, o foco entra nele e o resto da página fica inerte; ao fechar, volta para o botão
  const abriu = useRef(false);
  useEffect(() => {
    if (!menuOpen) {
      const foco = document.activeElement;
      if (abriu.current && (foco === document.body || foco?.closest('#nf-sidebar'))) botaoMenu.current?.focus();
      abriu.current = false;
      return;
    }
    abriu.current = true;
    document.querySelector<HTMLElement>('#nf-sidebar a')?.focus();
    // A tela ficou larga (celular deitado, janela esticada): o menu vira fixo e a página não pode continuar inerte
    const larga = window.matchMedia('(min-width: 1081px)');
    const fechar = () => setMenuOpen(false);
    larga.addEventListener('change', fechar);
    return () => larga.removeEventListener('change', fechar);
  }, [menuOpen]);

  return (
    <>
      <a className="skip-link" inert={menuOpen} href="#conteudo">Pular para o conteúdo</a>
      <div className="app">
        <Sidebar section={section} open={menuOpen} apiOnline={apiOnline} aoFechar={() => setMenuOpen(false)} />
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
        <div className="main" inert={menuOpen}>
          <header className="topbar">
            <Button ref={botaoMenu} variant="ghost" icon className="menu-toggle" data-tour="menu" aria-label="Abrir menu" aria-expanded={menuOpen}
              aria-controls="nf-sidebar" onClick={() => setMenuOpen((o) => !o)}><Menu className="icon" /></Button>
            <Brand />
            <nav className="crumbs" aria-label="Você está em">
              <span>{section === 'settings' ? 'Configurações' : 'NeuraField'}</span><span aria-hidden>/</span>
              <span aria-current="page">{crumb}</span>
            </nav>
            <button type="button" className="search-trigger" data-tour="busca" onClick={() => setPalette(true)} aria-label="Abrir busca rápida">
              <Search className="icon icon-sm" /><span>Pesquisar na plataforma...</span><span className="kbd">Ctrl K</span>
            </button>
            <div className="topbar-actions">
              {user ? (
                <>
                  <Sino />
                  <AccountMenu />
                </>
              ) : (
                <>
                  <Button variant="ghost" to="/login" className="hide-sm">Entrar</Button>
                  <Button to="/cadastro">Criar conta</Button>
                </>
              )}
            </div>
          </header>

          <AvisoEmail />
          <AnimatePresence mode="wait" initial={false}>
            <motion.main ref={focarPagina} key={pathname} id="conteudo" tabIndex={-1} className="page"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              {outlet}
            </motion.main>
          </AnimatePresence>

          <Rodape />
        </div>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <div inert={menuOpen}>
        <ReadAloud />
        <SuporteChat />
      </div>
      <Tour />
    </>
  );
}
