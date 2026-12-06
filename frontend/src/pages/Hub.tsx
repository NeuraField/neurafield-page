import { motion } from 'motion/react';
import {
  Activity, ArrowRight, BadgeCheck, Fingerprint, KeyRound, LayoutGrid, LifeBuoy, Link2, Lock, Plug, Server, Shield,
  ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Users, Zap,
} from 'lucide-react';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { SpotlightCard } from '../components/ui/Spotlight';
import { asset } from '../lib/config';

const EASE = [0.22, 1, 0.36, 1] as const;

const MODULOS = [
  { to: '/', icon: LayoutGrid, nome: 'NeuraHub', tag: ['Núcleo', 'tag-cyan'],
    texto: 'Centro de integração e controle. O núcleo que conecta todos os sistemas da NeuraField.' },
  { to: '/neuraplace', icon: ShoppingBag, nome: 'NeuraPlace', tag: ['Marketplace', 'tag-purple'],
    texto: 'Produtos e serviços tecnológicos de ponta. Compare, escolha e adquira as ferramentas da NeuraField.' },
  { to: '/neurapartners', icon: Link2, nome: 'NeuraPartners', tag: ['Rede', 'tag-green'],
    texto: 'Alianças estratégicas que ampliam o alcance e o poder da plataforma no mercado.' },
  { to: '/neuracollaborators', icon: Users, nome: 'NeuraCollaborators', tag: ['Equipe', 'tag-cyan'],
    texto: 'A equipe e os colaboradores que constroem a NeuraField todos os dias.' },
  { to: '/neuramanager', icon: SlidersHorizontal, nome: 'NeuraManager', tag: ['Após a compra', 'tag-warn'],
    texto: 'Painel de gerenciamento e configuração dos seus produtos. Liberado após a compra.' },
] as const;

const PASSOS = [
  { to: '/conta/seguranca', n: '01', titulo: 'Crie e proteja sua conta', texto: 'Defina sua senha, ative a verificação em duas etapas e cadastre uma chave de acesso.' },
  { to: '/neuraplace', n: '02', titulo: 'Escolha um produto', texto: 'Explore o NeuraPlace, compare as opções e adquira o que faz sentido para você.' },
  { to: '/neuramanager', n: '03', titulo: 'Gerencie no NeuraManager', texto: 'Após a compra, configure e acompanhe seus produtos em um painel único.' },
];

const RECURSOS = [
  [ShieldCheck, 'Verificação em duas etapas'], [Fingerprint, 'Chaves de acesso (passkeys)'], [KeyRound, 'API Keys por domínio'],
  [Lock, 'Senhas com bcrypt'], [Server, 'PostgreSQL gerenciado'], [Zap, 'Pagamentos via Mercado Pago'],
  [Activity, 'Acessibilidade completa'], [BadgeCheck, 'Validação de e-mail real'], [Plug, 'Plugins e extensões'],
] as const;

const PILLS = [
  { label: 'NeuraPlace', icon: ShoppingBag, style: { top: '6%', right: '-2%' }, delay: 0 },
  { label: 'NeuraPartners', icon: Link2, style: { top: '46%', left: '-6%' }, delay: 1.2 },
  { label: 'NeuraCollaborators', icon: Users, style: { bottom: '5%', left: '10%' }, delay: 0.6 },
  { label: 'NeuraManager', icon: SlidersHorizontal, style: { bottom: '26%', right: '-5%' }, delay: 1.8, accent: true },
];

export default function Hub() {
  return (
    <>
      <section className="hero">
        <motion.div className="hero-copy" initial="hidden" animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09 } } }}>
          <motion.span className="hero-badge" variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}>
            <b>Novo</b> Pagamentos integrados e NeuraManager <ArrowRight className="icon icon-sm" />
          </motion.span>
          <motion.h1 variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } } }}>
            Inovação e inteligência em <span className="gradient-text">um único campo.</span>
          </motion.h1>
          <motion.p className="lead" variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}>
            A NeuraField reúne produtos, parceiros e ferramentas de gestão em uma plataforma segura,
            pensada para crescer junto com o seu projeto.
          </motion.p>
          <motion.div className="hero-actions" variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}>
            <Button size="lg" to="/neuraplace">Explorar o NeuraPlace <ArrowRight className="icon" /></Button>
            <Button size="lg" variant="ghost" to="/conta/planos">Conhecer os planos</Button>
          </motion.div>
          <motion.ul className="trust" variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}>
            <li><Shield className="icon" />Verificação em duas etapas</li>
            <li><KeyRound className="icon" />Chaves de acesso</li>
            <li><Plug className="icon" />API para integrações</li>
          </motion.ul>
        </motion.div>

        <motion.div className="orbit" aria-hidden initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: EASE, delay: 0.15 }}>
          <div className="ring ring-1" /><div className="ring ring-2" /><div className="ring ring-3" />
          <motion.img className="orbit-logo" src={asset('assets/imgs/nflogo.png')} alt=""
            animate={{ y: [0, -8, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} />
          {PILLS.map((p) => (
            <motion.span key={p.label} className={`orbit-pill${p.accent ? ' is-accent' : ''}`} style={p.style}
              initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, y: [0, -10, 0] }}
              transition={{ opacity: { delay: 0.5 + p.delay / 3 }, scale: { delay: 0.5 + p.delay / 3 },
                y: { duration: 5 + p.delay, repeat: Infinity, ease: 'easeInOut', delay: p.delay } }}>
              <p.icon className="icon" />{p.label}
            </motion.span>
          ))}
        </motion.div>
      </section>

      <div className="content">
        <Stagger className="stats">
          <StaggerItem className="stat"><b><AnimatedNumber value={5} /></b><span>Módulos integrados</span></StaggerItem>
          <StaggerItem className="stat"><b>2FA</b><span>Proteção reforçada da conta</span></StaggerItem>
          <StaggerItem className="stat"><b>API</b><span>Integração com sites permitidos</span></StaggerItem>
          <StaggerItem className="stat"><b>NI</b><span>Nexo Infinito ativo</span></StaggerItem>
        </Stagger>

        <Reveal className="marquee" aria-label="Recursos da plataforma">
          <div className="marquee-track">
            {[...RECURSOS, ...RECURSOS].map(([Icon, label], i) => (
              <span key={i} className="marquee-item" aria-hidden={i >= RECURSOS.length}><Icon className="icon icon-sm" />{label}</span>
            ))}
          </div>
        </Reveal>

        <section>
          <Reveal><h2 className="section-title">Módulos da plataforma</h2></Reveal>
          <Stagger className="cards-grid">
            {MODULOS.map((m) => (
              <StaggerItem key={m.nome} style={{ display: 'flex' }}>
                <SpotlightCard to={m.to} style={{ flex: 1 }}>
                  <span className="icon-tile"><m.icon className="icon icon-lg" /></span>
                  <span className="card-title">{m.nome}</span>
                  <p className="card-text">{m.texto}</p>
                  <span className="card-foot"><span className={`tag ${m.tag[1]}`}>{m.tag[0]}</span>
                    <span className="link">Acessar <ArrowRight className="icon icon-sm" /></span></span>
                </SpotlightCard>
              </StaggerItem>
            ))}
            <StaggerItem style={{ display: 'flex' }}>
              <div className="card dashed" style={{ flex: 1 }}>
                <span className="icon-tile"><LifeBuoy className="icon icon-lg" /></span>
                <span className="card-title">Precisa de ajuda?</span>
                <p className="card-text">Nossa equipe orienta você em cada etapa, do cadastro à configuração dos produtos.</p>
                <a className="link" href="#">Falar com o suporte <ArrowRight className="icon icon-sm" /></a>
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
              <div className="eyebrow" style={{ marginBottom: 10 }}><Sparkles className="icon icon-sm" /> Planos</div>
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
