/**
 * Depoimentos de clientes na página inicial. A lista vem do backend (só os que a equipe aprovou no painel da NF).
 * Quem está logado pode escrever, editar ou apagar o próprio depoimento; quem não está vê o convite para entrar.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { MessageSquareQuote, Star, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Reveal, Stagger, StaggerItem } from '../ui/Reveal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import type { Depoimento, MeuDepoimento, NovoDepoimento } from '../../lib/neura';

const STATUS = { pendente: 'Esperando aprovação', aprovado: 'Publicado no site', recusado: 'Não aprovado' } as const;

function Estrelas({ nota, tamanho = 16 }: { nota: number; tamanho?: number }) {
  return (
    <span className="depo-estrelas" role="img" aria-label={`Nota ${nota} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} width={tamanho} height={tamanho} aria-hidden className={i <= nota ? 'cheia' : ''} />)}
    </span>
  );
}

/** A partir de quantos depoimentos a lista vira carrossel em loop (com menos, fica em grade parada). */
const CARROSSEL_MIN = 3;

function Cartao({ d }: { d: Depoimento }) {
  return (
    <>
      <Estrelas nota={d.nota} />
      <blockquote>{d.texto}</blockquote>
      <p className="depo-autor"><strong>{d.nomeExibido}</strong>{d.detalhe && <span>{d.detalhe}</span>}</p>
    </>
  );
}

export function Depoimentos() {
  const { user } = useAuth();
  const toast = useToast();
  const [lista, setLista] = useState<Depoimento[] | null>(null);
  const [meu, setMeu] = useState<MeuDepoimento | null>(null);
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState<NovoDepoimento>({ nomeExibido: '', detalhe: '', nota: 0, texto: '' });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { api.depoimentos.lista().then(setLista).catch(() => setLista([])); }, []);
  useEffect(() => {
    if (!user) { setMeu(null); return; }
    api.depoimentos.meu().then((r) => setMeu(r.depoimento)).catch(() => {});
  }, [user]);

  const abrir = () => {
    setF(meu ? { nomeExibido: meu.nomeExibido, detalhe: meu.detalhe || '', nota: meu.nota, texto: meu.texto }
      : { nomeExibido: user?.nome || '', detalhe: '', nota: 0, texto: '' });
    setAberto(true);
  };
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.nota) { toast('Escolha uma nota de 1 a 5 estrelas.', 'error'); return; }
    setSalvando(true);
    try {
      const r = await api.depoimentos.salvar({ ...f, detalhe: f.detalhe?.trim() || undefined });
      setMeu(r.depoimento); setAberto(false); toast(r.mensagem, 'success');
    } catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };
  const apagar = async () => {
    if (!confirm('Apagar seu depoimento? Ele sai do site.')) return;
    try {
      await api.depoimentos.apagar(); setMeu(null); setAberto(false);
      setLista((l) => l && l.filter((d) => d.texto !== meu?.texto));
      toast('Depoimento apagado.', 'success');
    } catch (err) { toast((err as Error).message, 'error'); }
  };

  // Sem nenhum depoimento publicado, o visitante não vê uma seção vazia; quem tem conta vê o convite para escrever.
  if (!user && !lista?.length) return null;

  return (
    <section className="hub-sec" id="depoimentos">
      <Reveal className="sec-head">
        <h2>Quem usa, <span className="gradient-text">conta.</span></h2>
        <p className="sec-lead">Opiniões de clientes de verdade. Todo depoimento passa pela equipe da NF antes de aparecer aqui.</p>
      </Reveal>

      {!lista && <div className="skeleton" style={{ height: 160 }} />}
      {lista && lista.length > 0 && lista.length < CARROSSEL_MIN && (
        <Stagger className="depo-grid">
          {lista.map((d) => <StaggerItem key={d.id} className="depo-card"><Cartao d={d} /></StaggerItem>)}
        </Stagger>
      )}
      {lista && lista.length >= CARROSSEL_MIN && (
        // A lista vai duas vezes na faixa: quando a primeira metade sai pela esquerda, a segunda está no mesmo lugar e o loop não "pula".
        <div className="depo-carrossel" aria-label="Depoimentos de clientes">
          <div className="depo-faixa" style={{ animationDuration: `${lista.length * 9}s` }}>
            {[...lista, ...lista].map((d, i) => (
              <div key={`${d.id}-${i}`} className="depo-card" aria-hidden={i >= lista.length || undefined}><Cartao d={d} /></div>
            ))}
          </div>
        </div>
      )}
      {lista && !lista.length && (
        <div className="depo-vazio"><MessageSquareQuote className="icon" aria-hidden /><p>Ainda não tem depoimentos publicados. Já usou algum produto da NF? Seja o primeiro a contar como foi.</p></div>
      )}

      <div className="depo-acao">
        {!user && <Button variant="ghost" to="/login">Entre para deixar seu depoimento</Button>}
        {user && !aberto && (
          <div className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button variant="ghost" onClick={abrir}>{meu ? 'Editar meu depoimento' : 'Deixar meu depoimento'}</Button>
            {meu && <span className="tag tag-muted">{STATUS[meu.status]}</span>}
          </div>
        )}
      </div>

      {user && aberto && (
        <form className="depo-form panel" onSubmit={enviar}>
          {!user.emailVerificado && <div className="notice"><p>Confirme seu e-mail antes de enviar (veja o aviso no topo da página).</p></div>}
          <fieldset className="field depo-nota">
            <legend>Sua nota</legend>
            <div className="row" style={{ gap: 4 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" className={`depo-estrela-btn${i <= f.nota ? ' cheia' : ''}`} aria-pressed={i <= f.nota}
                  aria-label={`${i} estrela${i > 1 ? 's' : ''}`} onClick={() => setF({ ...f, nota: i })}><Star aria-hidden /></button>
              ))}
            </div>
          </fieldset>
          <div className="form-grid">
            <div className="field"><label htmlFor="d-nome">Como seu nome aparece</label>
              <input id="d-nome" className="input" required minLength={2} maxLength={60} placeholder="Ex.: Ana S." value={f.nomeExibido}
                onChange={(e) => setF({ ...f, nomeExibido: e.target.value })} /></div>
            <div className="field"><label htmlFor="d-detalhe">Empresa ou o que você faz <span className="card-text">(opcional)</span></label>
              <input id="d-detalhe" className="input" maxLength={80} placeholder="Ex.: Loja de roupas em BH" value={f.detalhe}
                onChange={(e) => setF({ ...f, detalhe: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="d-texto">Seu depoimento</label>
            <textarea id="d-texto" className="textarea" rows={4} required minLength={20} maxLength={600}
              placeholder="O que mudou no seu dia a dia com a NF?" value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
            <span className="card-text" style={{ fontSize: 12 }}>{f.texto.length}/600</span></div>
          <p className="card-text" style={{ fontSize: 13, margin: 0 }}>Ao enviar, você autoriza a NF a mostrar este texto, a nota e o nome acima no site. Você pode apagar quando quiser.</p>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <Button type="submit" disabled={salvando}>{salvando ? 'Enviando…' : 'Enviar depoimento'}</Button>
            <Button type="button" variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
            {meu && <Button type="button" variant="ghost" onClick={apagar}><Trash2 className="icon icon-sm" />Apagar</Button>}
          </div>
        </form>
      )}
    </section>
  );
}
