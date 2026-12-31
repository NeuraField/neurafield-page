/** NeuraPartners: o que a parceria oferece, como funciona e o formulário. Mesmo estilo da NeuraHub. */
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, BookOpen, Cpu, Handshake, Send, Server } from 'lucide-react';
import { COMISSAO_MAXIMA, MinhasIndicacoes, RegrasComissao } from '../components/indicacao/Comissao';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { useToast } from '../context/ToastContext';
import { SOBRE } from '../lib/sobre';
import { api } from '../lib/api';
import { initials } from '../lib/format';
import type { ParceiroEmDestaque, PedidoParceria } from '../lib/neura';

const PORTES = [['mei', 'MEI'], ['micro', 'Microempresa'], ['pequena', 'Pequena empresa'], ['media', 'Média empresa'], ['grande', 'Grande empresa']] as const;
const VAZIO: PedidoParceria = {
  nome: '', empresa: '', porte: '', sobre: '', motivo: '', oferece: '', recebe: '', email: '', telefone: '', redeSocial: '', maisSobre: '', website: '',
};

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
  const parceiro = useAuth().user?.equipe?.cargo === 'parceiro';
  const [enviando, setEnviando] = useState(false);
  // Sem parceiros (ou com o servidor fora do ar) a seção nem aparece
  const [parceiros, setParceiros] = useState<ParceiroEmDestaque[]>([]);
  useEffect(() => { api.parceiros.lista().then(setParceiros).catch(() => {}); }, []);

  const [f, setF] = useState<PedidoParceria>(VAZIO);
  const [erro, setErro] = useState('');
  const set = (k: keyof PedidoParceria) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro('');
    if (!e.currentTarget.reportValidity()) { play('error'); return; }
    setEnviando(true);
    try {
      const limpo = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as PedidoParceria;
      const r = await api.parceiros.solicitar(limpo);
      setF(VAZIO);
      play('submit');
      toast(r.mensagem, 'success');
    } catch (err) {
      play('error');
      setErro((err as Error).message);
    } finally { setEnviando(false); }
  };
  const irParaForm = () => document.getElementById('parceiro')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <div className="sec-head">
          <h1 className="pag-titulo">Crescer junto rende mais</h1>
          <p className="sec-lead">Conecte sua empresa à NeuraField e leve automação com IA a mais pequenos negócios.</p>
        </div>
        {!parceiro && <div className="pag-acoes"><Button onClick={irParaForm}>Quero ser parceiro <ArrowDown className="icon icon-sm" /></Button></div>}
      </header>

      {parceiro && (
        <section className="hub-sec">
          <div className="sec-head"><h2>Suas indicações</h2></div>
          <MinhasIndicacoes pagina="/neurapartners" />
        </section>
      )}

      {parceiros.length > 0 && (
        <section className="hub-sec">
          <div className="sec-head"><h2>Quem já é parceiro</h2></div>
          <ul className="parceiros">
            {parceiros.map((x) => (
              <li key={x.id} className="parceiro">
                {x.logo ? <img className="parceiro-logo" src={x.logo} alt="" width={72} height={72} />
                  : <span className="parceiro-logo" aria-hidden>{initials(x.nome)}</span>}
                <div>
                  <h3>{x.nome}</h3>
                  <p>{x.frase}</p>
                  {x.site && <a className="link" href={x.site} target="_blank" rel="noopener noreferrer" aria-label={`Visitar o site: ${x.nome} (abre em outra aba)`}>Visitar o site</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="porque">
        <div className="porque-texto">
          <h2>Uma parceria que entrega</h2>
          <p className="sec-lead">O parceiro divulga, indica, reporta erros e manda ideias, como um colaborador, com comissão maior e outros benefícios
            da NF. Sem contrato complicado: a gente conversa, entende o encaixe e começa pequeno.</p>
        </div>
        <div className="porque-lista">
          {SOBRE.parceiro.beneficios.map(([t, d]) => (
            <div key={t} className="porque-item"><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      <RegrasComissao maximo={COMISSAO_MAXIMA.parceiro}>
        {!parceiro && <>
          <p className="sec-lead">Ainda não é parceiro? Qualquer pessoa pode indicar como colaborador, de 10% a {COMISSAO_MAXIMA.colaborador}%.</p>
          <div><Button variant="ghost" to="/neuracollaborators">Indicar como colaborador</Button></div>
        </>}
      </RegrasComissao>

      <section className="hub-sec">
        <div className="sec-head">
          <h2>Quatro caminhos para somar</h2>
          <p className="sec-lead">A rede de parceiros está começando agora. Quem entra primeiro ajuda a definir como ela vai funcionar.</p>
        </div>
        <div className="seg-grid seg-4">
          {AREAS.map(([Icone, t, d]) => (
            <div key={t} className="seg-item"><Icone className="icon" aria-hidden /><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      <section className="hub-sec">
        <div className="sec-head">
          <h2>Três passos até a parceria</h2>
        </div>
        <div className="passos">
          {SOBRE.parceiro.passos.map((p, i) => (
            <div key={p} className="passo"><span className="passo-n">{i + 1}</span><p>{p}</p></div>
          ))}
        </div>
      </section>

      <div>
        <section className="pag-form" id="parceiro" style={{ scrollMarginTop: 'calc(var(--topbar-h) + 24px)' }}>
          <div className="sec-head">
            <h2>Seja um parceiro NeuraField</h2>
            <p className="sec-lead">Conte quem é a sua empresa e qual troca você imagina: o que vocês oferecem à NF e o que querem em troca. A equipe responde pelo contato informado.</p>
          </div>
          {erro && <div className="notice notice-error" role="alert"><p>{erro}</p></div>}
          <form onSubmit={enviar} className="form-parceiro">
            <div className="form-grid">
              <div className="field"><label htmlFor="p-nome">Qual é o seu nome?</label>
                <input id="p-nome" className="input" required minLength={2} maxLength={80} autoComplete="name" value={f.nome} onChange={set('nome')} /></div>
              <div className="field"><label htmlFor="p-empresa">Qual é o nome da sua empresa?</label>
                <input id="p-empresa" className="input" required minLength={2} maxLength={120} autoComplete="organization" value={f.empresa} onChange={set('empresa')} /></div>
              <div className="field"><label htmlFor="p-porte">Qual é o porte da sua empresa?</label>
                <select id="p-porte" className="input" required value={f.porte} onChange={set('porte')}>
                  <option value="" disabled>Escolha</option>
                  {PORTES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select></div>
              <div className="field"><label htmlFor="p-email">E-mail de contato</label>
                <input id="p-email" className="input" type="email" required maxLength={254} autoComplete="email" placeholder="contato@empresa.com" value={f.email} onChange={set('email')} /></div>
              <div className="field"><label htmlFor="p-tel">Número de contato (comercial ou pessoal)</label>
                <input id="p-tel" className="input" type="tel" required pattern="\+?[0-9\s\(\)\-.]{8,25}" autoComplete="tel" placeholder="(11) 98888-7777" value={f.telefone} onChange={set('telefone')} /></div>
              <div className="field"><label htmlFor="p-rede">LinkedIn ou Instagram da empresa <span className="card-text">(opcional)</span></label>
                <input id="p-rede" className="input" maxLength={300} placeholder="instagram.com/suaempresa" value={f.redeSocial} onChange={set('redeSocial')} /></div>
            </div>
            <div className="field"><label htmlFor="p-sobre">Sobre o que é a sua empresa?</label>
              <textarea id="p-sobre" className="textarea" rows={3} required minLength={10} maxLength={1000} placeholder="O que vocês fazem e para quem" value={f.sobre} onChange={set('sobre')} /></div>
            <div className="field"><label htmlFor="p-motivo">O que te levou a querer ser parceiro?</label>
              <textarea id="p-motivo" className="textarea" rows={3} required minLength={10} maxLength={1000} value={f.motivo} onChange={set('motivo')} /></div>
            <div className="field"><label htmlFor="p-oferece">O que você pretende oferecer como benefício para a NF?</label>
              <textarea id="p-oferece" className="textarea" rows={3} required minLength={5} maxLength={1000} placeholder="Ex.: divulgação, desconto nos seus serviços, indicação de clientes, pagamento por um serviço" value={f.oferece} onChange={set('oferece')} /></div>
            <div className="field"><label htmlFor="p-recebe">O que você pretende receber da NF em troca?</label>
              <textarea id="p-recebe" className="textarea" rows={3} required minLength={5} maxLength={1000} placeholder="Ex.: desconto nos planos, ajuda com marketing, divulgação" value={f.recebe} onChange={set('recebe')} /></div>
            <div className="field"><label htmlFor="p-mais">Fale mais sobre a sua empresa <span className="card-text">(opcional)</span></label>
              <textarea id="p-mais" className="textarea" rows={4} maxLength={3000} value={f.maisSobre} onChange={set('maisSobre')} /></div>
            {/* Campo escondido contra robôs: pessoas não veem nem preenchem */}
            <input className="sr-only" tabIndex={-1} aria-hidden autoComplete="off" name="website" value={f.website} onChange={set('website')} />
            <p className="card-text" style={{ fontSize: 13 }}>A parceria é só para empresas, do MEI à grande empresa. Usamos esses dados só para avaliar e responder
              o seu pedido (<Link className="link" to="/privacidade">Política de Privacidade</Link>).</p>
            <Button type="submit" size="lg" loading={enviando}><Send className="icon" />Enviar pedido de parceria</Button>
          </form>
        </section>
      </div>
    </div>
  );
}
