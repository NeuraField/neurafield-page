import { NavLink } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronLeft, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { asset } from '../../lib/config';
import { capitalize } from '../../lib/format';
import { INTERNO, PLATFORM, SETTINGS, type NavItem } from '../../lib/nav';

function Brand() {
  return (
    <NavLink to="/" className="brand" aria-label="NeuraField, ir para o início">
      <img src={asset('assets/imgs/nflogo.png')} alt="" />
      <span><span className="brand-name">Neura<span>Field</span></span><span className="brand-tag">Plataforma</span></span>
    </NavLink>
  );
}

function Item({ item, locked }: { item: NavItem; locked: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.to === '/'} data-tour={`nav:${item.to}`} className={`nav-link${locked ? ' is-locked' : ''}`}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <Icon className="icon" aria-hidden />
          <span>{item.label}</span>
          {locked && (
            <span className="lock" title="Liberado após a compra de um produto">
              <Lock className="icon icon-sm" aria-hidden /><span className="sr-only">(bloqueado)</span>
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export function Sidebar({ section, open, apiOnline }: { section: 'platform' | 'settings'; open: boolean; apiOnline: boolean | null }) {
  const { user } = useAuth();
  const hasProduct = Boolean(user?.temAcessoManager);

  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} id="nf-sidebar">
      <Brand />
      {section === 'settings' ? (
        <nav className="nav" aria-label="Configurações">
          <NavLink className="nav-back" to="/"><ChevronLeft className="icon icon-sm" />Voltar para a plataforma</NavLink>
          <div className="nav-label">Configurações</div>
          {SETTINGS.map((i) => <Item key={i.to} item={i} locked={false} />)}
        </nav>
      ) : (
        <nav className="nav" aria-label="Módulos da plataforma">
          <div className="nav-label">Plataforma</div>
          {PLATFORM.map((i) => <Item key={i.to} item={i} locked={Boolean(i.requiresProduct && !hasProduct)} />)}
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
            <NavLink className="btn btn-ghost btn-sm btn-block" to="/conta/planos" style={{ color: 'var(--accent)' }}>Gerenciar plano</NavLink>
          </div>
        )}
        <div className="status" title="Status da API">
          <span className={`status-dot${apiOnline === false ? ' is-off' : ''}`} />
          {apiOnline === false ? 'API indisponível no momento' : 'Sistemas operacionais'}
        </div>
      </div>
    </aside>
  );
}
