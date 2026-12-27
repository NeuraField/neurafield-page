/** Página inicial: o que os produtos fazem, quanto custam e como começar. O texto institucional fica em /sobre. */
import { motion } from 'motion/react';
import {
  ArrowRight, Brain, Check, CheckCircle2, Code2, CreditCard, Database, KeyRound, Lock, MessageCircle, Plus, ShieldCheck,
} from 'lucide-react';
import { Demonstracao } from '../components/home/Demonstracao';
import { Depoimentos } from '../components/home/Depoimentos';
import { Orbit } from '../components/home/Orbit';
import { BotaoTeste, usePodeTestar } from '../components/loja/TesteGratis';
import { Button } from '../components/ui/Button';
import { SupportLink } from '../components/ui/SupportLink';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { useAuth } from '../context/AuthContext';
import { usePlans, useProducts } from '../hooks/useCatalog';
import { config } from '../lib/config';
import { money } from '../lib/format';
import { VITRINE } from '../lib/vitrine';

const EASE = [0.22, 1, 0.36, 1] as const;

const PASSOS = [
  { titulo: 'Crie sua conta', texto: `Leva um minuto. Você testa o Core por ${config.TESTE_DIAS} dias sem cadastrar cartão.` },
  { titulo: 'Conte sobre o seu negócio', texto: 'Horários, preços, entrega, trocas. Escreva do seu jeito, como explicaria para um funcionário novo.' },
  { titulo: 'Ligue e acompanhe', texto: 'Coloque o atendente no seu site ou no Telegram e veja cada conversa no NeuraManager.' },
];

/** Garantias reais da plataforma (sem promessas que o sistema ainda não cumpre). */
const GARANTIAS = [
  [CreditCard, 'Pagamento pelo Mercado Pago', 'Os dados do seu cartão não passam pelos nossos servidores.'],
  [ShieldCheck, 'Verificação em duas etapas', 'App autenticador, chaves de acesso (passkeys) e códigos de recuperação.'],
  [KeyRound, 'Seus dados, suas regras', 'Veja e apague o que a Neura lembra e exporte tudo quando quiser.'],
  [Database, 'Backups automáticos', 'Cópia diária dos seus dados: 7 dias no Essencial e 30 dias no Core.'],
] as const;

/** Respostas iguais às do suporte (backend/src/services/suporte.service.js) e ao que o sistema faz hoje. */
const FAQ: [string, string][] = [
  ['Preciso entender de tecnologia para usar?',
    'Não. Os produtos já vêm prontos: nada de chave de API, servidor ou instalação. Você configura tudo pelo NeuraManager, com textos simples.'],
  ['O que acontece quando o teste grátis acaba?',
    'A IA pausa e nada do que você criou é apagado. Como o teste não pede cartão, nenhuma cobrança acontece sozinha.'],
  ['O NeuraBot inventa resposta?',
    'Ele responde só com o que você escreveu sobre o seu negócio. Quando não sabe ou o cliente pede uma pessoa, ele passa o contato que você cadastrou. Como toda IA, pode errar: por isso todas as conversas ficam salvas para você conferir.'],
  ['Qual a diferença entre os planos?',
    'O Essencial traz os três produtos com limites para começar. O Core tem mais limite, memória integrada entre as IAs e automações.'],
  ['Funciona no celular?',
    'Sim. O site e o NeuraManager funcionam no navegador do celular, sem instalar nada.'],
  ['Como cancelo ou peço reembolso?',
    'A assinatura é cancelada por você em Pedidos e pagamentos, a qualquer hora. Para reembolso, fale com a equipe pelo botão Ajuda: nos primeiros 7 dias da compra é um direito seu.'],
];

/** O NeuraManager em miniatura: só telas que existem. */
const PAINEL = [
  [MessageCircle, 'Conversas do NeuraBot', '2 pedem você'],
  [Brain, 'Memória da Neura', 'Ligada'],
  [CreditCard, 'Plano', 'Essencial'],
] as const;

const subir = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };

export default function Hub() {
  const { user } = useAuth();
  const { data: produtos } = useProducts();
  const { data: planos } = usePlans();
  const podeTestar = usePodeTestar();
  const preco = (slug: string) => produtos?.find((p) => p.slug === slug)?.preco;
  const menorPreco = produtos?.filter((p) => VITRINE.some((v) => v.slug === p.slug)).reduce((m, p) => Math.min(m, p.preco), Infinity);
  const essencial = planos?.find((p) => p.slug === 'essencial');
  const separados = VITRINE.reduce((s, v) => s + (preco(v.slug) ?? 0), 0);

  /** O botão principal: testar (quem pode), abrir o painel (quem já tem produto) ou ver os planos. */
  const principal = podeTestar ? <BotaoTeste size="lg" />
    : user?.temAcessoManager ? <Button size="lg" to="/neuramanager">Abrir o NeuraManager <ArrowRight className="icon" /></Button>
      : <Button size="lg" to="/planos">Escolher um plano <ArrowRight className="icon" /></Button>;

  return (
    <>
      <section className="hero">
        <motion.div className="hero-copy" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07 } } }}>
          <h1>Seu negócio <span className="gradient-text">no automático.</span> Você no controle.</h1>
          <p className="lead">
            A Neura responde seus clientes, arruma suas planilhas e escreve seus posts. Você configura em minutos e acompanha tudo num painel só.
          </p>
          <motion.div className="hero-actions" variants={subir}>
            {principal}
            <Button size="lg" variant="ghost" to="/planos">Ver planos e preços</Button>
          </motion.div>
          <motion.ul className="trust" variants={subir}>
            {podeTestar && <li><CheckCircle2 className="icon icon-sm" />{config.TESTE_DIAS} dias grátis, sem cartão</li>}
            {menorPreco && Number.isFinite(menorPreco) && <li><CheckCircle2 className="icon icon-sm" />Depois, a partir de {money(menorPreco)} por mês</li>}
            <li><CheckCircle2 className="icon icon-sm" />Suporte em português</li>
          </motion.ul>
        </motion.div>
        <Demonstracao />
      </section>

      <div className="content hub">
        {/* ─── Produtos ─── */}
        <section className="hub-sec" id="produtos">
          <Reveal className="sec-head">
            <h2>Três ferramentas. <span className="gradient-text">Uma só Neura.</span></h2>
            <p className="sec-lead">Compre só o que precisa e some os outros quando quiser.
              {essencial && <> Os três juntos saem por {money(essencial.precoMensal)} por mês no <b>Essencial</b>{separados > essencial.precoMensal && <>, em vez de {money(separados)}</>}.</>}</p>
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
                  {p.aviso && <p className="prod-aviso">{p.aviso}</p>}
                  <div className="prod-pe">
                    <span className="prod-preco">{valor ? <>{money(valor)}<small>/mês</small></> : ' '}</span>
                    <Button variant="ghost" size="sm" to={`/${p.slug}`}>Conhecer <ArrowRight className="icon icon-sm" /></Button>
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
        </section>

        {/* ─── Chat no site ─── */}
        <section className="hub-sec faixa-widget">
          <Reveal className="faixa-widget-texto">
            <h2>Já tem site? <span className="gradient-text">Cole uma linha</span> e o NeuraBot atende nele.</h2>
            <p className="sec-lead">Um botão de conversa no canto da página, com a cor da sua marca. O visitante pergunta de madrugada e recebe a resposta na hora.</p>
            <ul className="checklist-simples">
              <li><Check className="icon" aria-hidden />Funciona em WordPress, Wix, loja virtual ou site feito à mão</li>
              <li><Check className="icon" aria-hidden />Só abre nos endereços que você autorizar</li>
              <li><Check className="icon" aria-hidden />Incluso no NeuraBot, sem custo extra</li>
            </ul>
          </Reveal>
          <Reveal className="faixa-widget-codigo">
            <span className="faixa-widget-rotulo"><Code2 className="icon" aria-hidden />É só isto</span>
            <code>&lt;script src="https://neurafield.com.br/widget.js"<br />&nbsp;&nbsp;data-chave="a-chave-do-seu-site"<br />&nbsp;&nbsp;defer&gt;&lt;/script&gt;</code>
            <p>O NeuraManager entrega a linha pronta, com a sua chave.</p>
          </Reveal>
        </section>

        {/* ─── Como funciona ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <h2>Do cadastro ao <span className="gradient-text">primeiro atendimento.</span></h2>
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
            <h2>Tudo o que você usa, <span className="gradient-text">num painel só.</span></h2>
            <p className="sec-lead">No NeuraManager cada produto tem a sua aba, com conversas, ajustes e métricas. Você lê o que a Neura
              respondeu e corrige quando quiser.</p>
            <Button variant="ghost" to="/neuramanager">Conhecer o NeuraManager <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
          <Reveal>
            <figure className="painel-mini">
              <div className="painel-mini-topo"><Lock className="icon" aria-hidden />neurafield.com.br/neuramanager</div>
              <ul>
                {PAINEL.map(([Icone, nome, valor]) => (
                  <li key={nome}><Icone className="icon" aria-hidden /><span>{nome}</span><b>{valor}</b></li>
                ))}
              </ul>
              <div className="painel-mini-uso"><span>IA do NeuraBot este mês</span><span>312 de 1.200 créditos</span>
                <i aria-hidden><b style={{ width: '26%' }} /></i></div>
              <figcaption>Exemplo ilustrativo.</figcaption>
            </figure>
          </Reveal>
        </section>

        {/* ─── Segurança ─── */}
        <section className="hub-sec">
          <Reveal className="sec-head">
            <h2>Seus dados e seu dinheiro, <span className="gradient-text">protegidos.</span></h2>
          </Reveal>
          <Stagger className="seg-grid seg-4">
            {GARANTIAS.map(([Icon, titulo, texto]) => (
              <StaggerItem key={titulo} className="seg-item">
                <Icon className="icon" aria-hidden /><h3>{titulo}</h3><p>{texto}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* ─── Ecossistema ─── */}
        <section className="hub-sec eco-faixa">
          <Reveal className="eco-faixa-texto">
            <h2>Conheça a <span className="gradient-text">NeuraField.</span></h2>
            <p className="sec-lead">Quem somos, no que acreditamos e para onde vamos. E como trabalhar com a gente, como parceiro ou como parte da equipe.</p>
            <div className="hero-actions">
              <Button variant="ghost" to="/sobre">Sobre a NF</Button>
              <Button variant="ghost" to="/neurapartners">Parceiros</Button>
              <Button variant="ghost" to="/neuracollaborators">Equipe</Button>
            </div>
          </Reveal>
          <Orbit />
        </section>

        {/* ─── Perguntas frequentes ─── */}
        <section className="hub-sec faq-sec">
          <Reveal className="sec-head">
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

        {/* ─── Depoimentos (aprovados pela equipe no painel; some enquanto não houver nenhum) ─── */}
        <Depoimentos />

        {/* ─── Chamada final ─── */}
        <Reveal>
          <section className="cta-final">
            <h2>Coloque a Neura para <span className="gradient-text">trabalhar hoje.</span></h2>
            <p>{podeTestar ? `${config.TESTE_DIAS} dias do Core com os três produtos, sem cartão.` : 'Os três produtos num plano só, e você cancela quando quiser.'}</p>
            <div className="hero-actions">{principal}<Button size="lg" variant="ghost" to="/planos">Ver planos</Button></div>
          </section>
        </Reveal>
      </div>
    </>
  );
}
