import { motion } from 'motion/react';
import {
  Accessibility, ArrowRight, BarChart3, Boxes, Brain, Check, CheckCircle2, ClipboardList, Cpu, CreditCard, Database, KeyRound,
  LayoutDashboard, Lock, MailCheck, MessagesSquare, Network, Plug, Plus, RefreshCw, ShieldCheck, Target, Workflow,
  type LucideIcon,
} from 'lucide-react';
import { Orbit } from '../components/home/Orbit';
import { Depoimentos } from '../components/home/Depoimentos';
import { Button } from '../components/ui/Button';
import { SupportLink } from '../components/ui/SupportLink';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../hooks/useCatalog';
import { money } from '../lib/format';
import { NF } from '../lib/sobre';
import { VITRINE } from '../lib/vitrine';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Ícones na mesma ordem dos textos de lib/sobre.ts (NF.oQueFazemos.itens, NF.ecossistema.pecas e NF.diferencial.pilares). */
const ICONES_ATUACAO: LucideIcon[] = [Cpu, Workflow, Brain, BarChart3, ClipboardList, MessagesSquare, Plug];
const ICONES_ECOSSISTEMA: LucideIcon[] = [Workflow, Network, LayoutDashboard];
const ICONES_PILARES: LucideIcon[] = [Network, Brain, Accessibility, Boxes, RefreshCw, Target];


const PASSOS = [
  { titulo: 'Crie sua conta', texto: 'Leva um minuto e é grátis. Você só paga quando escolher um produto.' },
  { titulo: 'Escolha o que precisa', texto: 'Compre no NeuraPlace com Pix, cartão ou boleto. O produto é liberado assim que o pagamento é aprovado.' },
  { titulo: 'Ajuste e acompanhe', texto: 'No NeuraManager você diz como a Neura deve trabalhar e acompanha os resultados.' },
];

/** Garantias reais da plataforma (sem promessas que o sistema ainda não cumpre). */
const GARANTIAS = [
  [CreditCard, 'Pagamento pelo Mercado Pago', 'Pix, cartão e boleto. Os dados do cartão não passam pelos nossos servidores.'],
  [Lock, 'Senhas criptografadas', 'Guardadas com bcrypt, nunca em texto puro.'],
  [ShieldCheck, 'Verificação em duas etapas', 'App autenticador, chaves de acesso (passkeys) e códigos de recuperação.'],
  [Database, 'Banco de dados protegido', 'PostgreSQL gerenciado, com conexão criptografada e backups automáticos.'],
  [MailCheck, 'E-mail verificado', 'Domínios inexistentes e e-mails temporários são recusados no cadastro.'],
  [KeyRound, 'Seus dados, suas regras', 'Veja e apague o que a Neura lembra e exporte tudo quando quiser.'],
] as const;

/** Respostas iguais às do suporte (backend/src/services/suporte.service.js) e ao que o sistema faz hoje. */
const FAQ: [string, string][] = [
  ['Preciso entender de tecnologia para usar?',
    'Não. Os produtos já vêm prontos: nada de chave de API, servidor ou instalação. Você configura tudo pelo NeuraManager, com textos simples.'],
  ['Como funciona o pagamento?',
    'Pelo Mercado Pago, direto no site, com Pix, cartão ou boleto. O produto é liberado assim que o pagamento é aprovado (Pix e cartão costumam ser na hora).'],
  ['Qual a diferença entre os planos?',
    'O Essencial traz os três produtos com limites para começar. O Core tem mais limite, memória integrada entre as IAs e automações. Os preços estão em Planos.'],
  ['Funciona no celular?',
    'Sim. O site e o NeuraManager funcionam no navegador do celular, sem instalar nada.'],
  ['Esqueci minha senha. E agora?',
    'Use "Esqueci minha senha" na tela de login e siga o e-mail. Se perdeu o app do código de duas etapas, entre com um dos códigos de recuperação.'],
  ['Como cancelo ou peço reembolso?',
    'Fale com a equipe pelo botão Ajuda, no canto da tela. Abrimos um chamado e respondemos por e-mail.'],
];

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
  const { user } = useAuth();
  const { data: produtos } = useProducts();
  const preco = (slug: string) => produtos?.find((p) => p.slug === slug)?.preco;

  return (
    <>
      <section className="hero">
        <motion.div className="hero-copy" initial="hidden" animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.09 } } }}>
          <motion.span className="hero-badge" variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}>
            <b>Novo</b> NeuraBot, NeuraSheet e NeuraWave
          </motion.span>
          <motion.h1 variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }}>
            Seu negócio <span className="gradient-text">no automático.</span> Você no controle.
          </motion.h1>
          <motion.p className="lead" variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
            Atendimento, planilhas e redes sociais com inteligência artificial, prontos para usar.
            Você escolhe, ajusta em minutos e acompanha tudo num painel só.
          </motion.p>
          <motion.div className="hero-actions" variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}>
            <Button size="lg" to="/neuraplace">Ver os produtos <ArrowRight className="icon" /></Button>
            <Button size="lg" variant="ghost" to="/conta/planos">Planos</Button>
          </motion.div>
          <motion.ul className="trust" variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}>
            <li><CheckCircle2 className="icon icon-sm" />Pagamento seguro pelo Mercado Pago</li>
            <li><CheckCircle2 className="icon icon-sm" />Sem chave de API</li>
            <li><CheckCircle2 className="icon icon-sm" />Suporte em português</li>
          </motion.ul>
        </motion.div>

        <Orbit />
      </section>

      <div className="content hub">
        {/* ─── Produtos ─── */}
        <section className="hub-sec" id="produtos">
          <Reveal className="sec-head">
            <p className="eyebrow">Produtos</p>
            <h2>Três ferramentas. <span className="gradient-text">Uma só Neura.</span></h2>
            <p className="sec-lead">A mesma inteligência artificial cuida do atendimento, dos dados e da divulgação do seu negócio.
              Compre só o que precisa e some os outros quando quiser.</p>
          </Reveal>
          <Stagger className="prod-grid">
            {VITRINE.map((p) => {
              const valor = preco(p.slug);
              return (
                <StaggerItem key={p.slug} className="prod-card">
                  <p.icon className="prod-icon" aria-hidden />
                  <h3 className="prod-nome">Neura<span className="gradient-text">{p.sufixo}</span></h3>
                  <p className="prod-titulo">{p.titulo}</p>
                  <p className="prod-texto">{p.texto}</p>
                  <div className="prod-pe">
                    <span className="prod-preco">{valor ? <><small>a partir de</small> {money(valor)}<small>/mês</small></> : ' '}</span>
                    <Button variant="ghost" size="sm" to="/neuraplace">Conhecer <ArrowRight className="icon icon-sm" /></Button>
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
        </section>

        {/* ─── Ecossistema ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">Ecossistema</p>
            <h2>Produtos independentes. <span className="gradient-text">Um ecossistema integrado.</span></h2>
            <p className="sec-lead">{NF.ecossistema.intro}</p>
          </Reveal>
          <Stagger className="prod-grid">
            {NF.ecossistema.pecas.map(([nome, titulo, texto, status], i) => {
              const Icone = ICONES_ECOSSISTEMA[i];
              return (
                <StaggerItem key={nome} className="prod-card eco-card">
                  <div className="eco-topo">
                    <Icone className="prod-icon" aria-hidden />
                    <span className={`tag ${status === 'Disponível' ? 'tag-green' : 'tag-muted'}`}>{status}</span>
                  </div>
                  <h3 className="eco-nome">{nome}</h3>
                  <p className="prod-titulo">{titulo}</p>
                  <p className="prod-texto">{texto}</p>
                </StaggerItem>
              );
            })}
          </Stagger>
        </section>

        {/* ─── Como funciona ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">Como funciona</p>
            <h2>Do cadastro ao <span className="gradient-text">primeiro resultado.</span></h2>
          </Reveal>
          <Stagger className="passos">
            {PASSOS.map((p, i) => (
              <StaggerItem key={p.titulo} className="passo">
                <span className="passo-n">{i + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* ─── Painel ─── */}
        <section className="showcase hub-sec">
          <Reveal className="showcase-copy">
            <p className="eyebrow">NeuraManager</p>
            <h2>Tudo o que você comprou, <span className="gradient-text">num painel só.</span></h2>
            <p className="sec-lead">Cada produto tem a sua aba, com métricas, ajustes e acessibilidade. O painel abre sozinho
              depois da primeira compra.</p>
            <Button variant="ghost" to="/neuramanager">Conhecer o NeuraManager <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
          <ProductPreview />
        </section>

        {/* ─── O que é a NF ─── */}
        <section className="hub-sec porque" id="sobre">
          <Reveal className="porque-texto">
            <p className="eyebrow">O que é a NeuraField</p>
            <h2>Tecnologia inteligente. <span className="gradient-text">Soluções reais.</span> Possibilidades infinitas.</h2>
          </Reveal>
          <Reveal className="nf-textos">
            {NF.oQueE.map((t) => <p key={t}>{t}</p>)}
            <blockquote className="nf-destaque">{NF.crenca}</blockquote>
          </Reveal>
        </section>

        {/* ─── O que fazemos ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">O que fazemos</p>
            <h2>Automação, IA e software para <span className="gradient-text">o dia a dia.</span></h2>
            <p className="sec-lead">{NF.oQueFazemos.intro}</p>
          </Reveal>
          <Stagger className="atuacao">
            {NF.oQueFazemos.itens.map((t, i) => {
              const Icone = ICONES_ATUACAO[i];
              return <StaggerItem key={t} className="atuacao-item"><Icone className="icon" aria-hidden /><span>{t}</span></StaggerItem>;
            })}
          </Stagger>
          <Reveal><p className="sec-lead">{NF.oQueFazemos.fecho}</p></Reveal>
        </section>

        {/* ─── O problema ─── */}
        <section className="hub-sec porque">
          <Reveal className="porque-texto">
            <p className="eyebrow">Qual problema resolvemos</p>
            <h2>Menos tempo no operacional. <span className="gradient-text">Mais tempo para crescer.</span></h2>
            {NF.problema.textos.map((t) => <p key={t} className="sec-lead">{t}</p>)}
          </Reveal>
          <div className="nf-textos">
            <p className="nf-rotulo">A NeuraField busca enfrentar esses desafios por meio de soluções que:</p>
            <Stagger className="porque-lista">
              {NF.problema.solucoes.map((t) => (
                <StaggerItem key={t} className="porque-item nf-solucao"><Check className="icon" aria-hidden /><p>{t}</p></StaggerItem>
              ))}
            </Stagger>
            <blockquote className="nf-destaque">{NF.problema.proposito}</blockquote>
          </div>
        </section>

        {/* ─── Diferencial ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">Nosso diferencial</p>
            <h2>Útil sozinho. <span className="gradient-text">Melhor em conjunto.</span></h2>
            <p className="sec-lead">{NF.diferencial.intro}</p>
          </Reveal>
          <Stagger className="seg-grid">
            {NF.diferencial.pilares.map(([titulo, texto], i) => {
              const Icone = ICONES_PILARES[i];
              return (
                <StaggerItem key={titulo} className="seg-item">
                  <Icone className="icon" aria-hidden /><h3>{titulo}</h3><p>{texto}</p>
                </StaggerItem>
              );
            })}
          </Stagger>
        </section>

        {/* ─── Segurança ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">Segurança</p>
            <h2>Seus dados e seu dinheiro, <span className="gradient-text">protegidos.</span></h2>
          </Reveal>
          <Stagger className="seg-grid">
            {GARANTIAS.map(([Icon, titulo, texto]) => (
              <StaggerItem key={titulo} className="seg-item">
                <Icon className="icon" aria-hidden /><h3>{titulo}</h3><p>{texto}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* ─── Parceiros e colaboradores ─── */}
        <section className="hub-sec duo">
          <Reveal className="duo-card">
            <p className="eyebrow">Parceiros e oportunidades</p>
            <h3>Inovação se constrói <span className="gradient-text">em conjunto.</span></h3>
            {NF.parceiros.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-lista">
              {NF.parceiros.possibilidades.map((t) => <li key={t}><Check className="icon icon-sm" aria-hidden />{t}</li>)}
            </ul>
            <p className="duo-fecho">{NF.parceiros.fecho}</p>
            <Button variant="ghost" to="/neurapartners#parceiro">Seja parceiro <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
          <Reveal className="duo-card">
            <p className="eyebrow">Nossos colaboradores</p>
            <h3>Feita por pessoas, <span className="gradient-text">para pessoas.</span></h3>
            {NF.colaboradores.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-valores" aria-label="O que valorizamos">
              {NF.colaboradores.valores.map((v) => <li key={v} className="tag tag-muted">{v}</li>)}
            </ul>
            <p className="duo-fecho">{NF.colaboradores.fecho}</p>
            <Button variant="ghost" to="/neuracollaborators#fazer-parte">Trabalhe com a gente <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
        </section>

        {/* ─── Perguntas frequentes ─── */}
        <section className="hub-sec faq-sec">
          <Reveal className="sec-head">
            <p className="eyebrow">Dúvidas</p>
            <h2>Perguntas <span className="gradient-text">frequentes</span></h2>
            <p className="sec-lead">Não achou sua resposta? <SupportLink className="link">Fale com a gente</SupportLink> ou toque em Ajuda.</p>
          </Reveal>
          <Reveal className="faq">
            {FAQ.map(([q, r]) => (
              <details key={q}>
                <summary>{q}<Plus className="icon" aria-hidden /></summary>
                <p>{r}</p>
              </details>
            ))}
          </Reveal>
        </section>

        {/* ─── Visão de futuro ─── */}
        <section className="hub-sec visao">
          <Reveal className="sec-head visao-head">
            <p className="eyebrow">Nossa visão de futuro</p>
            <h2>Estamos <span className="gradient-text">apenas começando.</span></h2>
          </Reveal>
          <Reveal className="visao-textos">
            {NF.visao.map((t) => <p key={t}>{t}</p>)}
            <p className="visao-assinatura">{NF.assinatura}</p>
          </Reveal>
        </section>

        {/* ─── Depoimentos (aprovados pela equipe no painel) ─── */}
        <Depoimentos />

        {/* ─── Chamada final ─── */}
        <Reveal>
          <section className="cta-final">
            <h2>Pronto para colocar seu negócio <span className="gradient-text">no automático?</span></h2>
            <p>Crie sua conta grátis e veja tudo por dentro antes de comprar.</p>
            <div className="hero-actions">
              {user
                ? <Button size="lg" to="/neuraplace">Ver os produtos <ArrowRight className="icon" /></Button>
                : <Button size="lg" to="/cadastro">Criar minha conta <ArrowRight className="icon" /></Button>}
              <Button size="lg" variant="ghost" to="/conta/planos">Ver planos</Button>
            </div>
          </section>
        </Reveal>
      </div>
    </>
  );
}
