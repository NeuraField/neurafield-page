/** Sobre a NeuraField: quem somos, o que fazemos e para onde vamos. Os textos ficam em lib/sobre.ts (NF). */
import {
  Accessibility, ArrowRight, BarChart3, Boxes, Brain, Check, ClipboardList, Cpu, LayoutDashboard, MessagesSquare, Network, Plug,
  RefreshCw, Target, Workflow, type LucideIcon,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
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
          <div className="porque-texto">
            <h2>Tecnologia inteligente. Soluções reais.</h2>
          </div>
          <div className="nf-textos">
            {NF.oQueE.map((t) => <p key={t}>{t}</p>)}
            <blockquote className="nf-destaque">{NF.crenca}</blockquote>
          </div>
        </section>

        <section className="hub-sec">
          <div className="sec-head">
            <h2>O que fazemos</h2>
            <p className="sec-lead">{NF.oQueFazemos.intro}</p>
          </div>
          <div className="atuacao">
            {NF.oQueFazemos.itens.map((t, i) => {
              const Icone = ICONES_ATUACAO[i];
              return <div key={t} className="atuacao-item"><Icone className="icon" aria-hidden /><span>{t}</span></div>;
            })}
          </div>
          <div><p className="sec-lead">{NF.oQueFazemos.fecho}</p></div>
        </section>

        <section className="hub-sec porque">
          <div className="porque-texto">
            <h2>Menos tempo no operacional. Mais tempo para crescer.</h2>
            {NF.problema.textos.map((t) => <p key={t} className="sec-lead">{t}</p>)}
          </div>
          <div className="nf-textos">
            <p className="nf-rotulo">A NeuraField busca enfrentar esses desafios por meio de soluções que:</p>
            <div className="porque-lista">
              {NF.problema.solucoes.map((t) => (
                <div key={t} className="porque-item nf-solucao"><Check className="icon" aria-hidden /><p>{t}</p></div>
              ))}
            </div>
            <blockquote className="nf-destaque">{NF.problema.proposito}</blockquote>
          </div>
        </section>

        <section className="hub-sec">
          <div className="sec-head">
            <h2>Produtos independentes. Um ecossistema integrado.</h2>
            <p className="sec-lead">{NF.ecossistema.intro}</p>
          </div>
          <div className="prod-grid">
            {NF.ecossistema.pecas.map(([nome, titulo, texto, status], i) => {
              const Icone = ICONES_ECOSSISTEMA[i];
              return (
                <div key={nome} className="prod-card eco-card">
                  <div className="eco-topo">
                    <Icone className="prod-icon" aria-hidden />
                    <span className={`tag ${status === 'Disponível' ? 'tag-green' : 'tag-muted'}`}>{status}</span>
                  </div>
                  <h3 className="eco-nome">{nome}</h3>
                  <p className="prod-titulo">{titulo}</p>
                  <p className="prod-texto">{texto}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="hub-sec">
          <div className="sec-head">
            <h2>Útil sozinho. Melhor em conjunto.</h2>
            <p className="sec-lead">{NF.diferencial.intro}</p>
          </div>
          <div className="seg-grid">
            {NF.diferencial.pilares.map(([titulo, texto], i) => {
              const Icone = ICONES_PILARES[i];
              return (
                <div key={titulo} className="seg-item">
                  <Icone className="icon" aria-hidden /><h3>{titulo}</h3><p>{texto}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="hub-sec duo">
          <div className="duo-card">
            <h3>Inovação se constrói em conjunto.</h3>
            {NF.parceiros.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-lista">
              {NF.parceiros.possibilidades.map((t) => <li key={t}><Check className="icon icon-sm" aria-hidden />{t}</li>)}
            </ul>
            <p className="duo-fecho">{NF.parceiros.fecho}</p>
            <Button variant="ghost" to="/neurapartners#parceiro">Seja parceiro <ArrowRight className="icon icon-sm" /></Button>
          </div>
          <div className="duo-card">
            <h3>Feita por pessoas, para pessoas.</h3>
            {NF.colaboradores.textos.map((t) => <p key={t}>{t}</p>)}
            <ul className="duo-valores" aria-label="O que valorizamos">
              {NF.colaboradores.valores.map((v) => <li key={v} className="tag tag-muted">{v}</li>)}
            </ul>
            <p className="duo-fecho">{NF.colaboradores.fecho}</p>
            <Button variant="ghost" to="/neurapartners#indique">Indique e ganhe <ArrowRight className="icon icon-sm" /></Button>
          </div>
        </section>

        <section className="hub-sec visao">
          <div className="sec-head visao-head">
            <h2>Estamos apenas começando.</h2>
          </div>
          <div className="visao-textos">
            {NF.visao.map((t) => <p key={t}>{t}</p>)}
            <p className="visao-assinatura">{NF.assinatura}</p>
          </div>
        </section>
      </div>
    </>
  );
}
