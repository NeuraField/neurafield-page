/** NeuraPartners: "Indique e ganhe" (qualquer pessoa), os níveis de parceiro (empresas) e o formulário da parceria. */
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { INDIQUE, MinhasIndicacoes, RegrasComissao } from '../components/indicacao/Comissao';
import { NiveisParceiro, nomeDoNivel } from '../components/indicacao/Niveis';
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

export default function Partners() {
  const toast = useToast();
  const { play } = useSound();
  const parceiro = useAuth().user?.equipe?.cargo === 'parceiro';
  const [enviando, setEnviando] = useState(false);
  // Sem parceiros (ou com o servidor fora do ar) a seção nem aparece
  const [parceiros, setParceiros] = useState<ParceiroEmDestaque[]>([]);
  const [nivel, setNivel] = useState<number | null>(null);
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
  const irPara = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="content hub pag">
      <header className="pag-topo">
        <div className="sec-head">
          <h1 className="pag-titulo">Traga clientes e receba comissão</h1>
          <p className="sec-lead">Qualquer pessoa pode indicar. Empresas podem virar parceiras, com comissão maior e os produtos da NF de graça.</p>
        </div>
        {!parceiro && <div className="pag-acoes">
          <Button onClick={irPara('indique')}>Pegar meu link</Button>
          <Button variant="ghost" onClick={irPara('parceiro')}>Quero ser parceiro</Button>
        </div>}
      </header>

      <section className="hub-sec" id="indique">
        <div className="sec-head">
          <h2>{parceiro ? 'Suas indicações' : 'Indique e ganhe'}</h2>
          {!parceiro && <p className="sec-lead">Mande o seu link para quem tem um negócio. Cada cliente que vier por ele rende de {INDIQUE.min}% a {INDIQUE.max}% do que pagar na primeira compra.</p>}
        </div>
        <MinhasIndicacoes pagina="/neurapartners" aoCarregar={setNivel} />
      </section>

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
                  {x.nivel && x.nivel > 1 && <p className="parceiro-nivel">{nomeDoNivel(x.nivel)}</p>}
                  <p>{x.frase}</p>
                  {x.site && <a className="link" href={x.site} target="_blank" rel="noopener noreferrer" aria-label={`Visitar o site: ${x.nome} (abre em outra aba)`}>Visitar o site</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <NiveisParceiro atual={nivel} />

      <RegrasComissao parceiro={parceiro} />

      {/* Quem já é parceiro não precisa dos passos nem do formulário */}
      {!parceiro && <>
      <section className="hub-sec">
        <div className="sec-head">
          <h2>Três passos até a parceria</h2>
        </div>
        <ol className="ini-passos loja-passos">{SOBRE.parceiro.passos.map((p) => <li key={p}><p>{p}</p></li>)}</ol>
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
      </>}
    </div>
  );
}
