import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Send } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { SpotlightCard } from '../components/ui/Spotlight';
import { useSound } from '../context/SoundContext';
import { useToast } from '../context/ToastContext';

const ESTRATEGICOS = [
  { mono: 'P1', area: 'Tecnologia', tag: 'tag-cyan' },
  { mono: 'P2', area: 'Infraestrutura', tag: 'tag-purple' },
  { mono: 'P3', area: 'Serviços', tag: 'tag-green' },
];
const REDE = ['Tecnologia', 'Educação', 'Serviços', 'Infraestrutura', 'Tecnologia', 'Educação', 'Serviços', 'Infraestrutura'];

export default function Partners() {
  const toast = useToast();
  const { play } = useSound();
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) { play('error'); return; }
    setEnviando(true);
    // TODO backend: POST /parceiros/solicitacoes (rota reservada, ainda responde 501)
    await new Promise((r) => setTimeout(r, 700));
    setEnviando(false);
    form.reset();
    play('submit');
    toast('Solicitação registrada! Nossa equipe vai responder em breve.', 'success');
  };

  return (
    <>
      <PageHeader eyebrow="NeuraPartners · Rede de parceiros" title="Neura" highlight="Partners"
        subtitle="Alianças estratégicas que ampliam o alcance e o poder da NeuraField no mercado."
        actions={<Button onClick={() => document.getElementById('parceiro')?.scrollIntoView({ behavior: 'smooth' })}>
          Quero ser parceiro</Button>} />

      <div className="content">
        <section>
          <Reveal><h2 className="section-title">Parceiros estratégicos</h2></Reveal>
          <Stagger className="cards-grid">
            {ESTRATEGICOS.map((p) => (
              <StaggerItem key={p.mono} style={{ display: 'flex' }}>
                <SpotlightCard as="article" className="card-link" style={{ flex: 1 }}>
                  <div className="row" style={{ gap: 14 }}>
                    <span className="mono">{p.mono}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <h3 className="card-title" style={{ fontSize: 18 }}>[Nome do parceiro]</h3>
                      <span className={`tag ${p.tag}`}>{p.area}</span>
                    </div>
                  </div>
                  <p className="card-text">Descrição curta da parceria e do que ela entrega aos usuários da NeuraField.</p>
                  <div className="card-foot"><Link className="link" to="#parceiro">Falar sobre parceria <ArrowRight className="icon icon-sm" /></Link></div>
                </SpotlightCard>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <section>
          <Reveal><h2 className="section-title">Rede de parceiros</h2></Reveal>
          <Stagger className="cards-grid" gap={0.04} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
            {REDE.map((area, i) => (
              <StaggerItem key={i} style={{ display: 'flex' }}>
                <SpotlightCard className="card-link" style={{ flex: 1, alignItems: 'center', textAlign: 'center', padding: '22px 16px' }}>
                  <span className="mono" style={{ width: 48, height: 48, fontSize: 17, color: '#a5b4fc' }}>R{i + 1}</span>
                  <strong>[Parceiro]</strong>
                  <span className="card-text" style={{ fontSize: 12.5 }}>{area}</span>
                </SpotlightCard>
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        <Reveal>
          <section className="split" id="parceiro" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="eyebrow">Parcerias</div>
              <h2 className="card-title" style={{ fontSize: 30, fontWeight: 800 }}>Seja um parceiro NeuraField</h2>
              <p className="card-text" style={{ fontSize: 15 }}>Conte quem você é e como podemos crescer juntos. Nossa equipe responde em breve.</p>
              <ul className="checklist">
                {['Visibilidade dentro da plataforma', 'Integração via API Keys', 'Canal direto com a equipe NeuraField'].map((t) => (
                  <li key={t}><span className="check"><Check className="icon icon-sm" /></span>{t}</li>
                ))}
              </ul>
            </div>
            <form onSubmit={enviar} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field"><label htmlFor="empresa">Nome da empresa</label>
                <input id="empresa" name="empresa" className="input" required placeholder="Sua empresa" autoComplete="organization" /></div>
              <div className="field"><label htmlFor="contato">E-mail de contato</label>
                <input id="contato" name="email" className="input" type="email" required placeholder="contato@empresa.com" autoComplete="email" /></div>
              <div className="field"><label htmlFor="msg">Como podemos nos conectar?</label>
                <textarea id="msg" name="mensagem" className="textarea" rows={4} placeholder="Conte brevemente sobre a parceria que você imagina" /></div>
              <Button type="submit" size="lg" loading={enviando}><Send className="icon" />Enviar solicitação</Button>
            </form>
          </section>
        </Reveal>
      </div>
    </>
  );
}
