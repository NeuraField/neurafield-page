/** NeuraPartners: o que a parceria oferece, como funciona e o formulário. Mesmo estilo da NeuraHub. */
import { useState, type FormEvent } from 'react';
import { ArrowDown, BookOpen, Cpu, Handshake, Send, Server } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { useSound } from '../context/SoundContext';
import { useToast } from '../context/ToastContext';
import { SOBRE } from '../lib/sobre';

/** Tipos de parceria que a NF procura (a rede ainda está começando: nada de nomes inventados). */
const AREAS = [
  [Cpu, 'Tecnologia', 'Sistemas, ERPs e lojas virtuais que querem conectar seus dados aos produtos da Neura.'],
  [Server, 'Infraestrutura', 'Hospedagem, nuvem e conectividade para quem roda a operação de pequenos negócios.'],
  [Handshake, 'Serviços', 'Agências, contadores e consultorias que atendem pequenos negócios e querem oferecer automação.'],
  [BookOpen, 'Educação', 'Escolas e cursos que ensinam empreendedorismo, tecnologia ou marketing digital.'],
] as const;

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
  const irParaForm = () => document.getElementById('parceiro')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <Reveal className="sec-head">
          <p className="eyebrow">NeuraPartners</p>
          <h1 className="pag-titulo">Crescer junto <span className="gradient-text">rende mais.</span></h1>
          <p className="sec-lead">Conecte sua empresa à NeuraField e leve automação com IA a mais pequenos negócios.</p>
        </Reveal>
        <div className="pag-acoes"><Button onClick={irParaForm}>Quero ser parceiro <ArrowDown className="icon icon-sm" /></Button></div>
      </header>

      <section className="porque">
        <Reveal className="porque-texto">
          <p className="eyebrow">Por que ser parceiro</p>
          <h2>Uma parceria <span className="gradient-text">que entrega.</span></h2>
          <p className="sec-lead">Sem contrato complicado: a gente conversa, entende o encaixe e começa pequeno.</p>
        </Reveal>
        <Stagger className="porque-lista">
          {SOBRE.parceiro.beneficios.map(([t, d]) => (
            <StaggerItem key={t} className="porque-item"><h3>{t}</h3><p>{d}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Quem procuramos</p>
          <h2>Quatro caminhos <span className="gradient-text">para somar.</span></h2>
          <p className="sec-lead">A rede de parceiros está começando agora. Quem entra primeiro ajuda a definir como ela vai funcionar.</p>
        </Reveal>
        <Stagger className="seg-grid seg-4">
          {AREAS.map(([Icone, t, d]) => (
            <StaggerItem key={t} className="seg-item"><Icone className="icon" aria-hidden /><h3>{t}</h3><p>{d}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <section className="hub-sec">
        <Reveal className="sec-head">
          <p className="eyebrow">Como funciona</p>
          <h2>Três passos <span className="gradient-text">até a parceria.</span></h2>
        </Reveal>
        <Stagger className="passos">
          {SOBRE.parceiro.passos.map((p, i) => (
            <StaggerItem key={p} className="passo"><span className="passo-n">{i + 1}</span><p>{p}</p></StaggerItem>
          ))}
        </Stagger>
      </section>

      <Reveal>
        <section className="pag-form" id="parceiro" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
          <div className="sec-head">
            <p className="eyebrow">Fale com a gente</p>
            <h2>Seja um parceiro <span className="gradient-text">NeuraField.</span></h2>
            <p className="sec-lead">Conte quem você é e como podemos crescer juntos. A equipe responde por e-mail.</p>
          </div>
          <form onSubmit={enviar} noValidate>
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
  );
}
