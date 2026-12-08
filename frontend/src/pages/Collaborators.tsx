/** NeuraCollaborators: como é construir a NF e como entrar no time. Mesmo estilo da NeuraHub. */
import { ArrowRight, Code2, Megaphone, Palette, Workflow } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { SOBRE } from '../lib/sobre';

const AREAS = [
  [Code2, 'Engenharia', 'Backend em Node, frontend em React e as IAs da NeuraFlow. Código revisado em pull request.'],
  [Palette, 'Design', 'Telas simples para quem não é técnico: fluxo de compra, NeuraManager e acessibilidade.'],
  [Megaphone, 'Marketing', 'Conteúdo e redes da NF, feitos com a própria NeuraWave.'],
  [Workflow, 'Operações', 'Suporte, organização no Trello e o dia a dia de quem usa os produtos.'],
] as const;

const abrirSuporte = () => document.querySelector<HTMLButtonElement>('.suporte-fab')?.click();

export default function Collaborators() {
  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <Reveal className="sec-head">
          <p className="eyebrow">NeuraCollaborators</p>
          <h1 className="pag-titulo">Quem constrói <span className="gradient-text">a Neura.</span></h1>
          <p className="sec-lead">Um time pequeno fazendo IA de verdade para pequenos negócios. Tem lugar para você.</p>
        </Reveal>
        <div className="pag-acoes"><Button onClick={abrirSuporte}>Quero colaborar <ArrowRight className="icon icon-sm" /></Button></div>
      </header>

      <section className="porque">
        <Reveal className="porque-texto">
          <p className="eyebrow">Como trabalhamos</p>
          <h2>Produto real, <span className="gradient-text">jeito profissional.</span></h2>
          <p className="sec-lead">{SOBRE.hoje.texto}</p>
        </Reveal>
        <Stagger className="porque-lista">
          {SOBRE.colaborador.beneficios.map(([t, d]) => (
            <StaggerItem key={t} className="porque-item"><h3>{t}</h3><p>{d}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Áreas</p>
          <h2>Onde você <span className="gradient-text">pode somar.</span></h2>
        </Reveal>
        <Stagger className="seg-grid seg-4">
          {AREAS.map(([Icone, t, d]) => (
            <StaggerItem key={t} className="seg-item"><Icone className="icon" aria-hidden /><h3>{t}</h3><p>{d}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className="hub-sec" id="fazer-parte" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
        <Reveal className="sec-head">
          <p className="eyebrow">{SOBRE.colaborador.titulo}</p>
          <h2>Do primeiro contato <span className="gradient-text">ao primeiro commit.</span></h2>
        </Reveal>
        <Stagger className="passos">
          {SOBRE.colaborador.passos.map((p, i) => (
            <StaggerItem key={p} className="passo"><span className="passo-n">{i + 1}</span><p>{p}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <Reveal className="cta-final">
        <h2>Bora construir <span className="gradient-text">junto?</span></h2>
        <p>Mande uma mensagem dizendo sua área e o que você quer construir.</p>
        <div className="hero-actions"><Button onClick={abrirSuporte}>Falar com a equipe <ArrowRight className="icon icon-sm" /></Button></div>
      </Reveal>
    </div>
  );
}
