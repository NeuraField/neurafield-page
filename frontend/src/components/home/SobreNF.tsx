/** Seção "Sobre a NeuraField" do NeuraHub. Os textos ficam em lib/sobre.ts. */
import { ArrowRight, Check, Compass, Flag, Lightbulb, Sparkles, Target, Wrench } from 'lucide-react';
import { Button } from '../ui/Button';
import { Reveal, Stagger, StaggerItem } from '../ui/Reveal';
import { SOBRE } from '../../lib/sobre';

export function SobreNF() {
  const s = SOBRE;
  return (
    <section id="sobre" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Reveal><div className="eyebrow">Sobre a NeuraField</div>
        <h2 className="section-title" style={{ marginTop: 6 }}>{s.oQueFaz.titulo}</h2>
        <p className="card-text" style={{ fontSize: 15.5, maxWidth: 760 }}>{s.oQueFaz.texto}</p></Reveal>

      <div className="two-col">
        <Reveal className="panel col-main">
          <h3 className="card-title"><Wrench className="icon" /> {s.hoje.titulo}</h3>
          <p className="card-text">{s.hoje.texto}</p>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {s.hoje.produtos.map(([n, t]) => <li key={n} className="list-row"><strong style={{ minWidth: 100 }}>{n}</strong><span className="card-text">{t}</span></li>)}
          </ul>
        </Reveal>
        <Reveal className="panel col-side">
          <h3 className="card-title"><Target className="icon" /> {s.objetivo.titulo}</h3>
          <p className="card-text">{s.objetivo.texto}</p>
          <ol className="timeline">
            {s.objetivo.etapas.map(([q, t]) => <li key={q}><div><strong>{q}</strong><div className="card-text" style={{ fontSize: 13.5 }}>{t}</div></div></li>)}
          </ol>
        </Reveal>
      </div>

      <Reveal className="panel">
        <h3 className="card-title"><Lightbulb className="icon" /> {s.problema.titulo}</h3>
        <p className="card-text" style={{ fontSize: 15 }}>{s.problema.texto}</p>
      </Reveal>

      <Reveal><h3 className="card-title"><Sparkles className="icon" /> {s.diferencial.titulo}</h3></Reveal>
      <Stagger className="assurance">
        {s.diferencial.itens.map(([t, d]) => (
          <StaggerItem key={t} className="assurance-item"><Check className="icon" /><div><strong>{t}</strong><span>{d}</span></div></StaggerItem>
        ))}
      </Stagger>

      <div className="two-col">
        <Reveal className="panel col-main">
          <h3 className="card-title"><Flag className="icon" /> {s.parceiro.titulo}</h3>
          <Lista passos={s.parceiro.passos} beneficios={s.parceiro.beneficios} />
          <div><Button variant="ghost" to="/neurapartners#parceiro">Quero ser parceiro <ArrowRight className="icon icon-sm" /></Button></div>
        </Reveal>
        <Reveal className="panel col-side">
          <h3 className="card-title"><Compass className="icon" /> {s.colaborador.titulo}</h3>
          <Lista passos={s.colaborador.passos} beneficios={s.colaborador.beneficios} />
          <div><Button variant="ghost" to="/neuracollaborators#fazer-parte">Quero colaborar <ArrowRight className="icon icon-sm" /></Button></div>
        </Reveal>
      </div>
    </section>
  );
}

export function Lista({ passos, beneficios }: { passos: string[]; beneficios: [string, string][] }) {
  return (
    <>
      <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>{passos.map((p) => <li key={p}>{p}</li>)}</ol>
      <strong style={{ marginTop: 4 }}>Benefícios</strong>
      <ul className="checklist">
        {beneficios.map(([t, d]) => <li key={t}><span className="check"><Check className="icon icon-sm" /></span><span><strong>{t}:</strong> {d}</span></li>)}
      </ul>
    </>
  );
}
