import { motion } from 'motion/react';
import {
  ArrowRight, CheckCircle2, CreditCard, Database, KeyRound, LayoutGrid, LifeBuoy, Link2, Lock, MailCheck, ShieldCheck,
  ShoppingBag, SlidersHorizontal, Users,
} from 'lucide-react';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Orbit } from '../components/home/Orbit';
import { SobreNF } from '../components/home/SobreNF';
import { Button } from '../components/ui/Button';
import { SupportLink } from '../components/ui/SupportLink';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { SpotlightCard } from '../components/ui/Spotlight';

const EASE = [0.22, 1, 0.36, 1] as const;

const MODULOS = [
  { to: '/', icon: LayoutGrid, nome: 'NeuraHub', tag: ['Núcleo', 'tag-cyan'],
    texto: 'O início de tudo: um resumo da plataforma e o caminho para cada parte dela.' },
  { to: '/neuraplace', icon: ShoppingBag, nome: 'NeuraPlace', tag: ['Marketplace', 'tag-purple'],
    texto: 'Onde você compra o NeuraBot, o NeuraSheet e a NeuraWave.' },
  { to: '/neurapartners', icon: Link2, nome: 'NeuraPartners', tag: ['Rede', 'tag-green'],
    texto: 'Empresas que trabalham com a NeuraField e como virar parceiro.' },
  { to: '/neuracollaborators', icon: Users, nome: 'NeuraCollaborators', tag: ['Equipe', 'tag-cyan'],
    texto: 'Quem faz a NeuraField.' },
  { to: '/neuramanager', icon: SlidersHorizontal, nome: 'NeuraManager', tag: ['Após a compra', 'tag-warn'],
    texto: 'Onde você usa e configura o que comprou. Abre depois da primeira compra.' },
] as const;

const PASSOS = [
  { to: '/conta/seguranca', n: '01', titulo: 'Crie e proteja sua conta', texto: 'Defina sua senha, ative a verificação em duas etapas e cadastre uma chave de acesso.' },
  { to: '/neuraplace', n: '02', titulo: 'Escolha um produto', texto: 'No NeuraPlace, veja o que cada produto faz e compre em poucos passos.' },
  { to: '/neuramanager', n: '03', titulo: 'Gerencie no NeuraManager', texto: 'Pagamento aprovado, o produto aparece no NeuraManager para você usar.' },
];

/** Garantias reais da plataforma (sem promessas que o sistema ainda não cumpre). */
const GARANTIAS = [
  [Lock, 'Senhas criptografadas', 'Guardadas com bcrypt, nunca em texto puro.'],
  [CreditCard, 'Pagamento pelo Mercado Pago', 'Pix, cartão e boleto. Os dados do cartão não passam pelos nossos servidores.'],
  [Database, 'Banco PostgreSQL gerenciado', 'Dados em PostgreSQL com conexão criptografada (SSL).'],
  [MailCheck, 'E-mail verificado', 'Domínios inexistentes e e-mails temporários são recusados no cadastro.'],
  [ShieldCheck, '2FA, chaves de acesso e códigos de recuperação', 'Entre com app autenticador ou passkey, e saia de todos os aparelhos com um clique.'],
  [Database, 'Backups e exportação', 'Backups automáticos dos seus dados e exportação completa quando você quiser.'],
] as const;

const BARRAS = [38, 52, 44, 61, 57, 70, 66, 82, 74, 90];

/** Janela ilustrativa do NeuraManager, para mostrar o produto logo de cara. */
function ProductPreview() {
  return (
    <motion.figure initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: EASE }}>
      <div className="preview" aria-hidden>
        <div className="preview-bar">
          <span className="preview-dots"><i /><i /><i /></span>
          <span className="preview-url"><Lock className="icon" />neurafield / neuramanager</span>
        </div>
        <div className="preview-body">
          <div className="preview-head">
            <div><strong>Visão geral</strong><small>Seus produtos e pedidos</small></div>
            <span className="tag tag-green tag-dot">Operacional</span>
          </div>
          <div className="preview-kpis">
            <div className="preview-kpi"><small>Produtos ativos</small><b>3</b></div>
            <div className="preview-kpi"><small>Pedidos pagos</small><b>12</b></div>
            <div className="preview-kpi"><small>Plano atual</small><b>Pro</b></div>
          </div>
          <div className="preview-chart">
            {BARRAS.map((h, i) => (
              <motion.i key={i} initial={{ height: 0 }} whileInView={{ height: `${h}%` }} viewport={{ once: true }}
                transition={{ duration: 0.7, ease: EASE, delay: 0.4 + i * 0.05 }} />
            ))}
          </div>
          <div className="preview-rows">
            <div className="preview-row"><CreditCard className="icon" /><span>Pagamentos · Mercado Pago</span><span className="tag tag-green">Conectado</span></div>
            <div className="preview-row"><ShieldCheck className="icon" /><span>Segurança da conta</span><span className="tag tag-cyan">Protegida</span></div>
            <div className="preview-row"><KeyRound className="icon" /><span>Chaves de API</span><span className="tag tag-muted">2 ativas</span></div>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">Prévia ilustrativa do painel NeuraManager.</figcaption>
    </motion.figure>
  );
}

export default function Hub() {
  return (
    <>
      <section className="hero">
        <motion.div className="hero-copy" initial="hidden" animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09 } } }}>
          <motion.span className="hero-badge" variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}>
            <b>Novo</b> NeuraBot, NeuraSheet e NeuraWave
          </motion.span>
          <motion.h1 variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}>
            Atendimento, planilhas e redes sociais, <span className="gradient-text">num lugar só.</span>
          </motion.h1>
          <motion.p className="lead" variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
            Ferramentas simples para o dia a dia de pequenos negócios. Você compra, configura em minutos
            e acompanha tudo pelo NeuraManager.
          </motion.p>
          <motion.div className="hero-actions" variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
            <Button size="lg" to="/neuraplace">Ver os produtos <ArrowRight className="icon" /></Button>
            <Button size="lg" variant="ghost" to="/conta/planos">Planos</Button>
          </motion.div>
          <motion.ul className="trust" variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}>
            <li><CheckCircle2 className="icon icon-sm" />Pagamento seguro pelo Mercado Pago</li>
            <li><CheckCircle2 className="icon icon-sm" />Senhas criptografadas</li>
            <li><CheckCircle2 className="icon icon-sm" />E-mail verificado</li>
          </motion.ul>
        </motion.div>

        <Orbit />
      </section>

      <div className="content">
        <Stagger className="stats">
          <StaggerItem className="stat"><b><AnimatedNumber value={3} /></b><span>Produtos prontos para usar</span></StaggerItem>
          <StaggerItem className="stat"><b>2FA</b><span>Proteção reforçada da conta</span></StaggerItem>
          <StaggerItem className="stat"><b>0</b><span>Chaves de API para configurar</span></StaggerItem>
          <StaggerItem className="stat"><b>Pix</b><span>Cartão e boleto também</span></StaggerItem>
        </Stagger>

        <section className="showcase">
          <Reveal className="showcase-copy">
            <div className="eyebrow">NeuraManager</div>
            <h2>O que você comprou, num painel só.</h2>
            <p className="card-text">Cada produto tem a sua aba, com métricas, personalização e acessibilidade.
              O painel abre sozinho depois da primeira compra.</p>
            <Button variant="ghost" to="/neuramanager">Conhecer o NeuraManager <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
          <ProductPreview />
        </section>

        <SobreNF />

        <section>
          <Reveal><h2 className="section-title">Segurança e infraestrutura</h2></Reveal>
          <Stagger className="assurance">
            {GARANTIAS.map(([Icon, titulo, texto]) => (
              <StaggerItem key={titulo} className="assurance-item">
                <Icon className="icon" /><div><strong>{titulo}</strong><span>{texto}</span></div>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <section>
          <Reveal><h2 className="section-title" id="modulos" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>Módulos da plataforma</h2></Reveal>
          <Stagger className="cards-grid">
            {MODULOS.map((m) => (
              <StaggerItem key={m.nome} style={{ display: 'flex' }}>
                <SpotlightCard to={m.to === '/' ? undefined : m.to} style={{ flex: 1 }}>
                  <span className="icon-tile"><m.icon className="icon icon-lg" /></span>
                  <span className="card-title">{m.nome}</span>
                  <p className="card-text">{m.texto}</p>
                  <span className="card-foot"><span className={`tag ${m.tag[1]}`}>{m.tag[0]}</span>
                    {m.to === '/'
                      ? <span className="tag tag-muted tag-dot">Você está aqui</span>
                      : <span className="link">Acessar <ArrowRight className="icon icon-sm" /></span>}</span>
                </SpotlightCard>
              </StaggerItem>
            ))}
            <StaggerItem style={{ display: 'flex' }}>
              <div className="card dashed" style={{ flex: 1 }}>
                <span className="icon-tile"><LifeBuoy className="icon icon-lg" /></span>
                <span className="card-title">Precisa de ajuda?</span>
                <p className="card-text">Nossa equipe orienta você em cada etapa, do cadastro à configuração dos produtos.</p>
                <SupportLink className="link">Falar com o suporte <ArrowRight className="icon icon-sm" /></SupportLink>
              </div>
            </StaggerItem>
          </Stagger>
        </section>

        <section>
          <Reveal><h2 className="section-title">Comece em três passos</h2></Reveal>
          <Stagger className="cards-grid">
            {PASSOS.map((p) => (
              <StaggerItem key={p.n} style={{ display: 'flex' }}>
                <SpotlightCard to={p.to} style={{ flex: 1 }}>
                  <span className="step-num">{p.n}</span>
                  <span className="card-title">{p.titulo}</span>
                  <p className="card-text">{p.texto}</p>
                </SpotlightCard>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <Reveal>
          <section className="cta-band">
            <div>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Planos</div>
              <h2>Escolha o plano ideal para o seu projeto.</h2>
              <p className="card-text" style={{ fontSize: 15, marginTop: 8 }}>
                Compare planos, adquira pacotes e libere o NeuraManager para gerenciar tudo em um só lugar.
              </p>
            </div>
            <Button size="lg" to="/conta/planos">Ver planos <ArrowRight className="icon" /></Button>
          </section>
        </Reveal>
      </div>
    </>
  );
}
