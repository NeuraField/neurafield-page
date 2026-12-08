import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, Mail } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ChipGroup } from '../components/ui/ChipGroup';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal } from '../components/ui/Reveal';
import { SpotlightCard } from '../components/ui/Spotlight';
import { Lista } from '../components/home/SobreNF';
import { SOBRE } from '../lib/sobre';

type Area = 'lead' | 'eng' | 'des' | 'ops';
const AREA: Record<Area, [string, string]> = {
  lead: ['Liderança', 'tag-warn'], eng: ['Engenharia', 'tag-cyan'], des: ['Design', 'tag-purple'], ops: ['Operações', 'tag-green'],
};
const PESSOAS: Area[] = ['lead', 'lead', 'eng', 'eng', 'eng', 'des', 'ops', 'ops'];

export default function Collaborators() {
  const [filtro, setFiltro] = useState<'all' | Area>('all');
  const lista = PESSOAS.map((area, i) => ({ area, id: `C${i + 1}` })).filter((p) => filtro === 'all' || p.area === filtro);

  return (
    <>
      <PageHeader eyebrow="NeuraCollaborators · Equipe" title="Neura" highlight="Collaborators"
        subtitle="A equipe e os colaboradores que constroem a NeuraField todos os dias." />
      <div className="content">
        <ChipGroup<'all' | Area> label="Filtrar por área" value={filtro} onChange={setFiltro} options={[
          { value: 'all', label: 'Todos' }, { value: 'lead', label: 'Liderança' }, { value: 'eng', label: 'Engenharia' },
          { value: 'des', label: 'Design' }, { value: 'ops', label: 'Operações' },
        ]} />

        <motion.div layout className="cards-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))' }}>
          <AnimatePresence mode="popLayout">
            {lista.map((p) => (
              <motion.div key={p.id} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.3 }} style={{ display: 'flex' }}>
                <SpotlightCard as="article" className="person card-link" style={{ flex: 1 }}>
                  <span className="avatar">{p.id}</span>
                  <div><h3 className="card-title" style={{ fontSize: 18 }}>[Nome Sobrenome]</h3><span className="card-text">[Cargo]</span></div>
                  <span className={`tag ${AREA[p.area][1]}`} style={{ alignSelf: 'center' }}>{AREA[p.area][0]}</span>
                  <div className="card-foot" style={{ width: '100%', justifyContent: 'center' }}>
                    <Button variant="ghost" size="sm" icon aria-label="Enviar e-mail"><Mail className="icon icon-sm" /></Button>
                    <Button variant="ghost" size="sm" icon aria-label="Abrir perfil externo"><ExternalLink className="icon icon-sm" /></Button>
                  </div>
                </SpotlightCard>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        <Reveal>
          <section className="panel" id="fazer-parte" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
            <h2 className="card-title">{SOBRE.colaborador.titulo}</h2>
            <p className="card-text">Procuramos pessoas que queiram construir IA aplicada a pequenos negócios com a gente.</p>
            <Lista passos={SOBRE.colaborador.passos} beneficios={SOBRE.colaborador.beneficios} />
            <div><Button variant="outline" onClick={() => document.querySelector<HTMLButtonElement>('.suporte-fab')?.click()}>Falar com a equipe</Button></div>
          </section>
        </Reveal>
      </div>
    </>
  );
}
