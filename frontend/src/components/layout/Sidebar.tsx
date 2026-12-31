import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronLeft, Lock, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { asset } from '../../lib/config';
import { capitalize } from '../../lib/format';
import { INTERNO, SETTINGS, abasNaOrdem, type NavItem } from '../../lib/nav';
import { Button } from '../ui/Button';
import { OrganizarAbas } from './OrganizarAbas';

export function Brand() {
  return (
    <NavLink to="/" className="brand" aria-label="NeuraField, ir para o início">
      <img src={asset('assets/imgs/nflogo-192.webp')} alt="" />
      <span className="brand-name">NeuraField</span>
    </NavLink>
  );
}

function Item({ item, locked, comTexto }: { item: NavItem; locked: boolean; comTexto?: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.to === '/'} data-tour={`nav:${item.to}`} className={`nav-link${locked ? ' is-locked' : ''}`}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <Icon className="icon" aria-hidden />
          <span className="nav-texto">{item.label}{comTexto && item.sub && <small>{item.sub}</small>}</span>
          {locked && (
            <span className="lock" title="Abre com o teste grátis ou depois da compra">
              <Lock className="icon icon-sm" aria-hidden /><span className="sr-only">(bloqueado)</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

interface Props { section: 'platform' | 'settings'; open: boolean; apiOnline: boolean | null; aoFechar: () => void }

export function Sidebar({ section, open, apiOnline, aoFechar }: Props) {
  const { user } = useAuth();
  const { prefs } = usePrefs();
  const [organizando, setOrganizando] = useState(false);
  const hasProduct = Boolean(user?.temAcessoManager);
  const abas = abasNaOrdem(prefs.menuOrdem);
  useEffect(() => setOrganizando(false), [open, section]);   // fechou o menu do celular ou mudou de área: termina

  return (
    <aside className={`sidebar tinta${open ? ' is-open' : ''}`} id="nf-sidebar">
      <Brand />
      <Button variant="text" icon className="menu-fechar" aria-label="Fechar menu" onClick={aoFechar}><X className="icon" /></Button>
      {section === 'settings' ? (
        <nav className="nav" aria-label="Configurações">
          <NavLink className="nav-back" to="/"><ChevronLeft className="icon icon-sm" />Voltar para a plataforma</NavLink>
          <div className="nav-label">Configurações</div>
          {SETTINGS.map((i) => <Item key={i.to} item={i} locked={false} />)}
        </nav>
      ) : (
        <nav className="nav" aria-label="Módulos da plataforma">
          <div className="nav-label nav-label-acao">
            <span>Plataforma</span>
            <button type="button" className="nav-organizar" onClick={() => setOrganizando((o) => !o)}>{organizando ? 'Pronto' : 'Organizar abas'}</button>
          </div>
          {organizando ? <OrganizarAbas abas={abas} />
            : abas.map((i) => <Item key={i.to} item={i} comTexto locked={Boolean(i.requiresProduct && !hasProduct)} />)}
          {Boolean(user?.equipe?.permissoes.length) && <>
            <div className="nav-label" style={{ marginTop: 16 }}>Equipe NF</div>
            {INTERNO.map((i) => <Item key={i.to} item={i} locked={false} />)}
          </>}
        </nav>
      )}
      <div className="sidebar-foot">
        {user && section === 'platform' && (
          <div className="plan-box">
            <small>Plano atual</small>
            <strong>{capitalize(user.plano || 'gratuito')}</strong>
            <NavLink className="btn btn-ghost btn-sm btn-block" to="/planos" style={{ color: 'var(--accent-text)' }}>{hasProduct ? 'Gerenciar plano' : 'Ver planos'}</NavLink>
          </div>
        )}
        {!user && (
          <div className="entrar-box">
            <Button block variant="ghost" to="/cadastro">Criar conta grátis</Button>
            <Button block variant="text" to="/login">Já tenho conta</Button>
          </div>
        )}
        <div className="status" role="status">
          <span className={`status-dot${apiOnline ? '' : ' is-off'}`} />
          {apiOnline === null ? 'Conectando ao servidor…' : apiOnline ? 'Site no ar' : 'Servidor fora do ar agora'}
        </div>
      </div>
    </aside>
  );
}
