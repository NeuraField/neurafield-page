import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { AtSign, BarChart3, Bot, Brain, ChevronRight, Lock, Megaphone, Package, Receipt, Shield, User } from 'lucide-react';
import { AcoesEncerrado, acessoEncerrado, tituloEncerrado } from '../components/manager/AcessoEncerrado';
import { ManagerNav } from '../components/manager/ManagerNav';
import { PrimeirosPassos } from '../components/manager/PrimeirosPassos';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { StatusTag } from '../components/ui/StatusTag';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { capitalize, date, money } from '../lib/format';
import { PRODUTOS, type UsoIA } from '../lib/neuraflow';
import type { OrderStatus } from '../lib/types';
import { config } from '../lib/config';
import { AvisoTeste, BotaoTeste, usePodeTestar } from '../components/loja/TesteGratis';

type Resumo = Awaited<ReturnType<typeof api.manager.resumo>>;

function Locked({ logado }: { logado: boolean }) {
  const { user } = useAuth();
  const pode = usePodeTestar();
  if (logado && acessoEncerrado(user)) {
    return (
      <section className="locked grid-bg">
        <div className="locked-card">
          <span className="lock-orb"><Lock className="icon" style={{ width: 28, height: 28 }} /></span>
          <h1>{tituloEncerrado(user)}</h1>
          <AcoesEncerrado />
        </div>
      </section>
    );
  }
  return (
    <section className="locked grid-bg">
      <motion.div className="locked-card" initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <span className="lock-orb"><Lock className="icon" style={{ width: 28, height: 28 }} /></span>
        <h1>O NeuraManager abre depois da primeira compra</h1>
        <p className="card-text" style={{ fontSize: 15.5, maxWidth: 480 }}>
          É aqui que você usa e configura os produtos que comprou.
        </p>
        <ol className="locked-steps">
          {!logado && <li>Entre ou crie sua conta</li>}
          <li>Escolha um produto no NeuraPlace</li>
          <li>Assine com cartão de crédito</li>
          <li>Pronto: o produto aparece aqui</li>
        </ol>
        {pode && <p className="card-text" style={{ fontSize: 15 }}>Ou experimente antes: <b>{config.TESTE_DIAS} dias do Core grátis</b>, sem cartão.</p>}
        <div className="row" style={{ justifyContent: 'center' }}>
          {pode && <BotaoTeste size="lg" />}
          {logado ? <Button size="lg" variant={pode ? 'ghost' : 'primary'} to="/neuraplace">Ir para o NeuraPlace</Button> : <Button size="lg" variant={pode ? 'ghost' : 'primary'} to="/login">Entrar na conta</Button>}
          <Button size="lg" variant="ghost" to="/planos">Ver planos</Button>
        </div>
      </motion.div>
    </section>
  );
}

export default function Manager() {
  const { user, isDemo } = useAuth();
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [uso, setUso] = useState<UsoIA | null>(null);
  const [erro, setErro] = useState('');

  const liberado = Boolean(user?.temAcessoManager) && !isDemo;

  const carregar = () => {
    setErro('');
    api.manager.resumo().then(setResumo).catch((e) => setErro(e.message));
  };

  useEffect(() => {
    if (!liberado) return;
    carregar();
    // Também acorda a neura-api (ela dorme no plano grátis do Render) antes de o cliente abrir um produto
    api.neuraflow.uso().then(setUso).catch(() => {});
  }, [liberado]);

  if (!liberado) return <Locked logado={Boolean(user) && !isDemo} />;

  return (
    <>
      <PageHeader eyebrow="NeuraManager · Gerenciamento e configuração" title="Neura" highlight="Manager"
        subtitle="Seus produtos, as contas que eles cuidam e o que aconteceu por último."
        actions={<><Button variant="ghost" to="/conta/perfil">Configurações da conta</Button><Button to="/neuraplace">Adicionar produto</Button></>} />
      <div className="content">
        <ManagerNav />
        <AvisoTeste />
        <PrimeirosPassos />
        {erro && (
          <div className="notice notice-error" role="alert"><p style={{ flex: 1 }}>{erro}</p>
            <Button size="sm" variant="ghost" onClick={carregar}>Tentar de novo</Button></div>
        )}
        <Stagger className="stats">
          <StaggerItem className="stat"><b><AnimatedNumber pad={1} value={user!.produtos.length} /></b><span>Produtos ativos</span></StaggerItem>
          <StaggerItem className="stat"><b style={{ fontSize: 24 }}>{capitalize(resumo?.plano.slug || user!.plano)}</b>
            <span>Plano{resumo?.plano.expiraEm ? ` · até ${date(resumo.plano.expiraEm)}` : ''}</span></StaggerItem>
          <StaggerItem className="stat"><b style={{ fontSize: 24 }}>{!uso ? '…' : uso.ilimitado ? 'Sem limite' : `${Math.round(uso.percentual ?? 0)}%`}</b>
            <span>{uso && !uso.ilimitado ? `da IA do mês usada · renova em ${uso.renova_em}` : 'IA do mês'}</span></StaggerItem>
        </Stagger>

        <div className="two-col">
          <div className="col-main">
            <Reveal className="panel">
              <div className="row-between"><h2>Produtos NeuraFlow</h2>
                {user!.equipe ? <span className="tag tag-cyan">NF · {user!.equipe.nome}</span>
                  : user!.proprietario && <span className="tag tag-cyan">Proprietária · plano máximo</span>}</div>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {PRODUTOS.map((p) => {
                  const tem = user!.produtos.includes(p.slug);
                  const Icone = { neurabot: Bot, neurasheet: BarChart3, neurawave: Megaphone }[p.slug];
                  return (
                    <li key={p.slug} className="list-row">
                      <span className="icone-quadro" style={{ width: 42, height: 42 }}><Icone className="icon" /></span>
                      <div style={{ flex: '1 1 180px' }}><strong>{p.nome}</strong>
                        <div className="card-text" style={{ fontSize: 12.5 }}>{p.descricao}</div></div>
                      {tem
                        ? <Button size="sm" to={`/neuramanager/${p.slug}`}>Abrir</Button>
                        : <Button size="sm" variant="ghost" to={`/checkout?produto=${p.slug}`}>Comprar</Button>}
                    </li>
                  );
                })}
              </ul>
            </Reveal>
            <Reveal className="panel">
              <div className="row-between"><h2>Memória da Neura</h2>
                <Button size="sm" to="/neuramanager/neura"><Brain className="icon" />Abrir</Button></div>
              <p className="card-text" style={{ margin: 0 }}>Escreva como a IA deve trabalhar (para todas ou para cada produto), veja o que ela lembra
                e quanto de IA cada produto já usou este mês.</p>
            </Reveal>
            {Boolean(resumo?.produtos.length) && <Reveal className="panel">
              <div className="row-between"><h2>Produtos avulsos</h2><Link className="link" to="/neuraplace">Ver no NeuraPlace</Link></div>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {resumo?.produtos.map((p) => (
                  <li key={p.slug} className="list-row">
                    <span className="icone-quadro" style={{ width: 46, height: 46 }}><Package className="icon" /></span>
                    <div style={{ flex: '1 1 180px' }}><strong>{p.nome}</strong>
                      <div className="card-text" style={{ fontSize: 12.5 }}>
                        Desde {date(p.desde)}{p.expiraEm ? ` · vale até ${date(p.expiraEm)}` : ' · vitalício'}</div></div>
                    <span className={`tag tag-dot ${p.status === 'ativo' ? 'tag-green' : 'tag-muted'}`}>{capitalize(p.status)}</span>
                  </li>
                ))}
              </ul>
            </Reveal>}
            {Boolean(resumo?.atividade.length) && <Reveal className="panel">
              <div className="row-between"><h2>Pagamentos recentes</h2><Link className="link" to="/conta/pedidos">Todos os pedidos</Link></div>
              <ol className="timeline">
                {resumo?.atividade.map((a) => (
                  <li key={a.pedidoId}><div style={{ flex: 1 }}>
                    <div className="row-between"><strong>Pedido de {money(a.total)}</strong><StatusTag status={a.status as OrderStatus} /></div>
                    <div className="card-text" style={{ fontSize: 12.5 }}>{date(a.data)}</div></div></li>
                ))}
              </ol>
            </Reveal>}
          </div>
          <div className="col-side">
            {resumo?.produtos.some((p) => p.ativacao) && <Reveal className="panel" style={{ gap: 10 }}>
              <h2>Contas gerenciadas</h2>
              {resumo?.produtos.filter((p) => p.ativacao).map((p) => (
                <Link key={p.slug} className="list-row" to={`/neuramanager/${p.slug}`}>
                  <AtSign className="icon" style={{ color: 'var(--accent-text)' }} />
                  <div style={{ flex: 1, minWidth: 0 }}><strong>@{p.ativacao!.usuario}</strong>
                    <div className="card-text" style={{ fontSize: 12.5 }}>{p.nome} · {p.ativacao!.email}</div></div>
                  <ChevronRight className="icon icon-sm" />
                </Link>
              ))}
            </Reveal>}
            <Reveal className="panel">
              <h2>Atalhos</h2>
              {([['/conta/perfil', User, 'Minha conta'], ['/conta/pedidos', Receipt, 'Pedidos e pagamentos'], ['/conta/seguranca', Shield, 'Privacidade e segurança']] as const)
                .map(([to, Icon, label]) => (
                  <Link key={to} className="list-row" to={to}><Icon className="icon" style={{ color: 'var(--accent-text)' }} />
                    <strong style={{ flex: 1 }}>{label}</strong><ChevronRight className="icon icon-sm" /></Link>
                ))}
            </Reveal>
          </div>
        </div>
      </div>
    </>
  );
}
