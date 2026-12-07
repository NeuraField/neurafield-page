import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { BarChart3, Bot, ChevronRight, KeyRound, Lock, Megaphone, Package, Plug, Shield } from 'lucide-react';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { StatusTag } from '../components/ui/StatusTag';
import { Switch } from '../components/ui/Switch';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { capitalize, date, money } from '../lib/format';
import { PRODUTOS } from '../lib/neuraflow';
import type { OrderStatus } from '../lib/types';

type Resumo = Awaited<ReturnType<typeof api.manager.resumo>>;

function Locked({ logado }: { logado: boolean }) {
  return (
    <section className="locked grid-bg">
      <motion.div className="locked-card" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <span className="lock-orb"><Lock className="icon" style={{ width: 38, height: 38 }} /></span>
        <h1>O NeuraManager ainda está bloqueado</h1>
        <p className="card-text" style={{ fontSize: 16, maxWidth: 480 }}>
          Ele é liberado assim que você concluir a compra de um produto ou plano. A partir daí, você gerencia e configura tudo por aqui.
        </p>
        <ol className="locked-steps">
          {!logado && <li>Entre ou crie sua conta NeuraField</li>}
          <li>Escolha um produto no NeuraPlace</li>
          <li>Conclua a compra com segurança pelo Mercado Pago</li>
          <li>O NeuraManager é liberado na hora</li>
        </ol>
        <div className="row" style={{ justifyContent: 'center' }}>
          {logado ? <Button size="lg" to="/neuraplace">Ir para o NeuraPlace</Button> : <Button size="lg" to="/login">Entrar na conta</Button>}
          <Button size="lg" variant="ghost" to="/conta/planos">Ver planos</Button>
        </div>
      </motion.div>
    </section>
  );
}

export default function Manager() {
  const { user, isDemo } = useAuth();
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [erro, setErro] = useState('');
  const [config, setConfig] = useState({ email: true, renovacao: true, manutencao: false, api: true });

  const liberado = Boolean(user?.temAcessoManager) && !isDemo;

  useEffect(() => {
    if (!liberado) return;
    api.manager.resumo().then(setResumo).catch((e) => setErro(e.message));
  }, [liberado]);

  if (!liberado) return <Locked logado={Boolean(user) && !isDemo} />;

  const s = resumo?.estatisticas;
  return (
    <>
      <PageHeader eyebrow="NeuraManager · Gerenciamento e configuração" title="Neura" highlight="Manager"
        subtitle="Gerencie e configure os seus produtos NeuraField em um só lugar."
        actions={<><Button variant="ghost" to="/conta/perfil">Configurações da conta</Button><Button to="/neuraplace">Adicionar produto</Button></>} />
      <div className="content">
        {erro && <div className="notice notice-error"><p>{erro}</p></div>}
        <Stagger className="stats">
          <StaggerItem className="stat"><b>{s ? <AnimatedNumber value={s.produtosAtivos} /> : '—'}</b><span>Produtos ativos</span></StaggerItem>
          <StaggerItem className="stat"><b style={{ fontSize: 24 }}>{capitalize(resumo?.plano.slug || user!.plano)}</b>
            <span>Plano{resumo?.plano.expiraEm ? ` · até ${date(resumo.plano.expiraEm)}` : ''}</span></StaggerItem>
          <StaggerItem className="stat"><b>{s ? <AnimatedNumber value={s.apiKeys} /> : '—'}</b><span>API Keys ativas</span></StaggerItem>
          <StaggerItem className="stat"><b>{s ? <AnimatedNumber value={s.pedidos} /> : '—'}</b><span>Pedidos recentes</span></StaggerItem>
        </Stagger>

        <div className="two-col">
          <div className="col-main">
            <Reveal className="panel">
              <div className="row-between"><h2>Produtos NeuraFlow</h2>
                {user!.proprietario && <span className="tag tag-cyan">Proprietária · plano máximo</span>}</div>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {PRODUTOS.map((p) => {
                  const tem = user!.produtos.includes(p.slug);
                  const Icone = { neurabot: Bot, neurasheet: BarChart3, neurawave: Megaphone }[p.slug];
                  return (
                    <li key={p.slug} className="list-row">
                      <span className="mono" style={{ width: 46, height: 46 }}><Icone className="icon" /></span>
                      <div style={{ flex: '1 1 180px' }}><strong>{p.nome}</strong>
                        <div className="card-text" style={{ fontSize: 12.5 }}>{p.descricao}</div></div>
                      {tem
                        ? <Button size="sm" to={`/neuramanager/${p.slug}`}>Abrir e configurar</Button>
                        : <Button size="sm" variant="ghost" to="/neuraplace">Conhecer</Button>}
                    </li>
                  );
                })}
              </ul>
            </Reveal>
            <Reveal className="panel">
              <div className="row-between"><h2>Seus produtos</h2><Link className="link" to="/neuraplace">Ver no NeuraPlace</Link></div>
              {!resumo && <div className="skeleton" style={{ height: 74 }} />}
              {resumo && !resumo.produtos.length && (
                <p className="card-text">Você ainda não tem produtos avulsos — seu acesso vem do plano {capitalize(resumo.plano.slug)}.</p>
              )}
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {resumo?.produtos.map((p) => (
                  <li key={p.slug} className="list-row">
                    <span className="mono" style={{ width: 46, height: 46 }}><Package className="icon" /></span>
                    <div style={{ flex: '1 1 180px' }}><strong>{p.nome}</strong>
                      <div className="card-text" style={{ fontSize: 12.5 }}>
                        Desde {date(p.desde)}{p.expiraEm ? ` · renova em ${date(p.expiraEm)}` : ' · vitalício'}</div></div>
                    <span className={`tag tag-dot ${p.status === 'ativo' ? 'tag-green' : 'tag-muted'}`}>{capitalize(p.status)}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal className="panel">
              <div className="row-between"><h2>Atividade recente</h2><Link className="link" to="/conta/pedidos">Todos os pedidos</Link></div>
              <ol className="timeline">
                {resumo?.atividade.map((a) => (
                  <li key={a.pedidoId}><div style={{ flex: 1 }}>
                    <div className="row-between"><strong>Pedido de {money(a.total)}</strong><StatusTag status={a.status as OrderStatus} /></div>
                    <div className="card-text" style={{ fontSize: 12.5 }}>{date(a.data)}</div></div></li>
                ))}
              </ol>
            </Reveal>
          </div>
          <div className="col-side">
            <Reveal className="panel" style={{ gap: 4 }}>
              <h2>Configuração rápida</h2><p className="card-text">Ajustes essenciais dos seus produtos.</p>
              {([
                ['email', 'Notificações por e-mail', 'Avisos de compra, renovação e segurança'],
                ['renovacao', 'Renovação automática', 'Mantém seus produtos sempre ativos'],
                ['manutencao', 'Modo manutenção', 'Pausa temporariamente o acesso público'],
                ['api', 'Acesso por API', 'Permite integrações com sites autorizados'],
              ] as const).map(([k, t, d]) => (
                <div key={k} className="setting-row"><div className="txt"><strong>{t}</strong><span>{d}</span></div>
                  <Switch label={t} checked={config[k]} onChange={(v) => setConfig((c) => ({ ...c, [k]: v }))} /></div>
              ))}
            </Reveal>
            <Reveal className="panel">
              <h2>Atalhos</h2>
              {([['/conta/api-keys', KeyRound, 'API Keys'], ['/conta/plugins', Plug, 'Plugins e extensões'], ['/conta/seguranca', Shield, 'Privacidade e segurança']] as const)
                .map(([to, Icon, label]) => (
                  <Link key={to} className="list-row" to={to}><Icon className="icon" style={{ color: 'var(--accent)' }} />
                    <strong style={{ flex: 1 }}>{label}</strong><ChevronRight className="icon icon-sm" /></Link>
                ))}
            </Reveal>
          </div>
        </div>
      </div>
    </>
  );
}
