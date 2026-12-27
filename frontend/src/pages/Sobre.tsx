/** Sobre a NeuraField: quem somos, o que fazemos e para onde vamos. Os textos ficam em lib/sobre.ts (NF). */
import {
  Accessibility, ArrowRight, BarChart3, Boxes, Brain, Check, ClipboardList, Cpu, LayoutDashboard, MessagesSquare, Network, Plug,
  RefreshCw, Target, Workflow, type LucideIcon,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { NF } from '../lib/sobre';

/** Ícones na mesma ordem dos textos de lib/sobre.ts. */
const ICONES_ATUACAO: LucideIcon[] = [Cpu, Workflow, Brain, BarChart3, ClipboardList, MessagesSquare, Plug];
const ICONES_ECOSSISTEMA: LucideIcon[] = [Workflow, Network, LayoutDashboard];
const ICONES_PILARES: LucideIcon[] = [Network, Brain, Accessibility, Boxes, RefreshCw, Target];

export default function Sobre() {
  return (
    <>
      <PageHeader eyebrow="Sobre" title="Neura" highlight="Field" subtitle={NF.slogan} />
      <div className="content hub">
        <section className="hub-sec porque" id="sobre">
          <Reveal className="porque-texto">
            <h2>Tecnologia inteligente. <span className="gradient-text">Soluções reais.</span></h2>
          </Reveal>
          <Reveal className="nf-textos">
            {NF.oQueE.map((t) => <p key={t}>{t}</p>)}
            <blockquote className="nf-destaque">{NF.crenca}</blockquote>
          </Reveal>
        </section>

        <section className="hub-sec">
          <Reveal className="sec-head">
            <h2>O que <span className="gradient-text">fazemos</span></h2>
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

        <section className="hub-sec porque">
          <Reveal className="porque-texto">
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

        <section className="hub-sec">
          <Reveal className="sec-head">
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

        <section className="hub-sec">
          <Reveal className="sec-head">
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

        <section className="hub-sec duo">
          <Reveal className="duo-card">
            <h3>Inovação se constrói <span className="gradient-text">em conjunto.</span></h3>
            {NF.parceiros.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-lista">
              {NF.parceiros.possibilidades.map((t) => <li key={t}><Check className="icon icon-sm" aria-hidden />{t}</li>)}
            </ul>
            <p className="duo-fecho">{NF.parceiros.fecho}</p>
            <Button variant="ghost" to="/neurapartners#parceiro">Seja parceiro <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
          <Reveal className="duo-card">
            <h3>Feita por pessoas, <span className="gradient-text">para pessoas.</span></h3>
            {NF.colaboradores.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-valores" aria-label="O que valorizamos">
              {NF.colaboradores.valores.map((v) => <li key={v} className="tag tag-muted">{v}</li>)}
            </ul>
            <p className="duo-fecho">{NF.colaboradores.fecho}</p>
            <Button variant="ghost" to="/neuracollaborators#fazer-parte">Trabalhe com a gente <ArrowRight className="icon icon-sm" /></Button>
          </Reveal>
        </section>

        <section className="hub-sec visao">
          <Reveal className="sec-head visao-head">
            <h2>Estamos <span className="gradient-text">apenas começando.</span></h2>
          </Reveal>
          <Reveal className="visao-textos">
            {NF.visao.map((t) => <p key={t}>{t}</p>)}
            <p className="visao-assinatura">{NF.assinatura}</p>
          </Reveal>
        </section>
      </div>
    </>
  );
}
