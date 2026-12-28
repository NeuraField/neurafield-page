/** NeuraWave no NeuraManager: criar posts com IA, agendar, conectar Instagram/TikTok e definir o perfil da marca. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, CalendarClock, Check, Copy, ExternalLink, Link2, MessageSquareOff, RefreshCw, Send, Sparkles } from 'lucide-react';
import { ArtesPost } from '../../components/manager/ArtesPost';
import { EscolherMidia, PreviaPost, type Midia } from '../../components/manager/MidiaPost';
import { AvisoRascunho, ForaDoPlano, ProdutoPage, TagCanal } from '../../components/manager/ProdutoPage';
import { OPCOES_TIKTOK_INICIAIS, OpcoesTikTokForm, faltaNoTikTok } from '../../components/manager/TikTokPostar';
import { Button } from '../../components/ui/Button';
import { Switch } from '../../components/ui/Switch';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { date, dateTime } from '../../lib/format';
import { local, sessao } from '../../lib/guardado';
import type {
  Briefing, Canal, CriadorTikTok, Desempenho as DadosDesempenho, OpcoesTikTok, OpcoesConexao, FormatoPost, PlanoConteudo, PostAgendado, PostGerado, Rede, StatusPost,
} from '../../lib/neuraflow';

const ABAS = [
  { id: 'criar', label: 'Criar posts' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'desempenho', label: 'Desempenho' },
  { id: 'contas', label: 'Contas' },
  { id: 'marca', label: 'Perfil da marca' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

type Marca = Pick<Briefing, 'negocio' | 'segmento' | 'publico' | 'objetivo' | 'tom' | 'evitar' | 'redes'> & {
  /** Fase de lançamento: novos posts saem com os comentários escondidos. */
  ocultar_comentarios: boolean;
  /** Instagram: reabre os comentários quando o post passar de N curtidas (0 = só manualmente). */
  liberar_com: number;
};
const MARCA_PADRAO: Marca = { negocio: '', segmento: '', publico: '', objetivo: 'atrair novos clientes',
  tom: 'próximo, animado e profissional', evitar: '', redes: ['instagram'], ocultar_comentarios: false, liberar_com: 30 };
const NOMES: Record<Rede, string> = { instagram: 'Instagram', tiktok: 'TikTok' };

export default function NeuraWave() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const pedida = ABAS.find((a) => a.id === params.get('aba'))?.id;
  const [aba, setAba] = useState<Aba>(params.get('confirmar') || params.get('erro') ? 'contas' : pedida ?? 'criar');
  useEffect(() => { if (pedida) setAba(pedida); }, [pedida]);      // os avisos do sino apontam para uma aba
  const trocarAba = (a: Aba) => { setAba(a); if (pedida) setParams({}, { replace: true }); };
  const [marca, setMarca] = useState<Marca | null>(null);
  const [erroMarca, setErroMarca] = useState(false);
  const [trabalho, mudarTrabalho] = useTrabalho(user?.id);
  const [contas, setContas] = useState<Canal[] | null>(null);
  const [erroContas, setErroContas] = useState(false);

  const lerMarca = () => {
    setErroMarca(false);
    api.neuraflow.preferencias.ler<Marca>('neurawave').then((m) => setMarca({ ...MARCA_PADRAO, ...m })).catch(() => setErroMarca(true));
  };
  const lerContas = () => {
    setErroContas(false);
    return api.neuraflow.canais.listar()
      .then((l) => setContas(l.filter((c) => c.tipo === 'instagram' || c.tipo === 'tiktok'))).catch(() => setErroContas(true));
  };
  useEffect(() => { lerMarca(); void lerContas(); }, []);

  // Volta do login do Instagram/TikTok: falta esta confirmação, com a pessoa logada, para a conta ficar ligada
  const confirmando = useRef(false);
  useEffect(() => {
    const codigo = params.get('confirmar'); const erro = params.get('erro');
    if ((!codigo && !erro) || confirmando.current) return;
    confirmando.current = true;
    const fim = () => { confirmando.current = false; setParams({}, { replace: true }); };
    if (erro) { toast(erro, 'error'); fim(); return; }
    api.neuraflow.conectar.confirmar(codigo!)
      .then((c) => { toast(`${NOMES[c.tipo as Rede]} conectado: ${c.nome}`, 'success'); if (trabalho.form.legenda) setAba('agenda'); return lerContas(); })
      .catch((e) => toast((e as Error).message, 'error')).finally(fim);
  }, [params, setParams, toast]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ProdutoPage slug="neurawave" nome="NeuraWave" abas={ABAS} aba={aba} onAba={trocarAba}
      subtitulo="Imagens e carrosséis para Instagram e TikTok, criados pela IA e aprovados por você.">
      {contas && !contas.length && (aba === 'criar' || aba === 'agenda') && (
        <div className="notice notice-warn wave-sem-conta"><Link2 className="icon" aria-hidden />
          <p><b>Nenhuma rede conectada.</b> Você já pode criar os posts. Para agendar daqui, conecte o Instagram ou o TikTok.</p>
          <Button size="sm" variant="outline" onClick={() => trocarAba('contas')}>Conectar</Button></div>
      )}
      {!marca && aba !== 'desempenho' && aba !== 'contas' && (erroMarca
        ? <div className="empty"><p>Não conseguimos carregar o perfil da sua marca.</p><Button onClick={lerMarca}>Tentar de novo</Button></div>
        : <div className="skeleton" style={{ height: 320 }} />)}
      {marca && aba === 'criar' && <Criar marca={marca} trabalho={trabalho} mudar={mudarTrabalho} onMarca={() => trocarAba('marca')}
        onAgendar={(p, i) => {
          mudarTrabalho({ form: { ...FORM_VAZIO, rede: p.rede, legenda: p.legenda, hashtags: p.hashtags.join(' ') }, origem: i });
          trocarAba('agenda');
        }} />}
      {marca && aba === 'agenda' && <Agenda marca={marca} contas={contas ?? []} trabalho={trabalho} mudar={mudarTrabalho} />}
      {aba === 'desempenho' && <Desempenho onCriar={() => trocarAba('criar')} />}
      {aba === 'contas' && <Contas contas={contas} erroContas={erroContas} lerContas={lerContas} />}
      {marca && aba === 'marca' && <PerfilMarca marca={marca} trabalho={trabalho} mudar={mudarTrabalho} onSalvo={(m) => setMarca({ ...MARCA_PADRAO, ...m })} />}
    </ProdutoPage>
  );
}

// ─── O que está em andamento (sobrevive à troca de aba e à ida ao Instagram para conectar) ───
interface FormPost { rede: Rede; legenda: string; hashtags: string; midia: Midia | null }
interface Trabalho {
  plano: PlanoConteudo | null; agendados: number[]; form: FormPost; origem: number | null; tema: string;
  /** Perfil da marca com mudanças ainda não salvas (null = igual ao salvo). */
  marca: Marca | null;
}
const FORM_VAZIO: FormPost = { rede: 'instagram', legenda: '', hashtags: '', midia: null };
const TRABALHO_VAZIO: Trabalho = { plano: null, agendados: [], form: FORM_VAZIO, origem: null, tema: '', marca: null };
/** Com função, a mudança parte do estado de agora (o envio de um vídeo termina bem depois do clique). */
type Mudar = (m: Partial<Trabalho> | ((t: Trabalho) => Partial<Trabalho>)) => void;

function useTrabalho(usuario?: string): [Trabalho, Mudar] {
  const chave = `nf.wave.${usuario ?? ''}`;
  const [trabalho, setTrabalho] = useState<Trabalho>(() => {
    try { return { ...TRABALHO_VAZIO, ...JSON.parse(sessao.ler(chave) || '{}') }; } catch { return TRABALHO_VAZIO; }
  });
  useEffect(() => {
    // A prévia local (blob:) morre ao sair da página: guarda o endereço do arquivo já enviado
    const m = trabalho.form.midia;
    const guardar = { ...trabalho, form: { ...trabalho.form, midia: m && { ...m, previa: m.url } } };
    sessao.gravar(chave, JSON.stringify(guardar));
  }, [chave, trabalho]);
  return [trabalho, (m) => setTrabalho((t) => ({ ...t, ...(typeof m === 'function' ? m(t) : m) }))];
}

// ─── Criar posts ────────────────────────────────────────────
function Criar({ marca, trabalho, mudar, onAgendar, onMarca }: { marca: Marca; trabalho: Trabalho; mudar: Mudar;
  onAgendar: (p: PostGerado, i: number) => void; onMarca: () => void }) {
  const toast = useToast();
  const { play } = useSound();
  const [quantidade, setQuantidade] = useState(3);
  const [formato, setFormato] = useState<FormatoPost>('carrossel');
  const [cor, setCor] = useState(() => local.ler('nf.wave.cor') || '#7c3aed');
  const [redes, setRedes] = useState<Rede[]>(marca.redes);
  const { plano, tema } = trabalho;
  const [gerando, setGerando] = useState(false);
  const [aprendeu, setAprendeu] = useState(false);

  useEffect(() => setRedes(marca.redes), [marca.redes]);
  useEffect(() => { api.neuraflow.wave.desempenho().then((d) => setAprendeu(Boolean(d.aprendizados))).catch(() => {}); }, []);

  const gerar = async (e: FormEvent) => {
    e.preventDefault();
    if (!marca.negocio) { toast('Preencha o perfil da marca primeiro.', 'error'); onMarca(); return; }
    setGerando(true);
    const { negocio, segmento, publico, objetivo, tom, evitar } = marca;
    try {
      const novo = await api.neuraflow.wave.plano({ negocio, segmento, publico, objetivo, tom, evitar, redes, formato, quantidade, tema });
      mudar({ plano: novo, agendados: [], origem: null });   // os de antes só saem quando os novos chegam
      play('submit');
    }
    catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setGerando(false); }
  };

  const alternar = (r: Rede) => setRedes((l) => (l.includes(r) ? (l.length > 1 ? l.filter((x) => x !== r) : l) : [...l, r]));

  return (
    <>
      <form className="panel" onSubmit={gerar}>
        <h2>Sobre o que vamos postar?</h2>
        {!marca.negocio && (
          <div className="notice notice-warn"><p>Conte primeiro sobre a sua marca em <button type="button" className="link" onClick={onMarca}>Perfil da marca</button>.</p></div>
        )}
        {aprendeu && (
          <div className="notice notice-success"><p><BarChart3 className="icon icon-sm" /> Os posts vão seguir o que mais funcionou
            na sua última análise de desempenho.</p></div>
        )}
        <div className="field"><label htmlFor="nw-tema">Tema, promoção ou data especial</label>
          <textarea id="nw-tema" className="textarea" rows={3} maxLength={500} value={tema} onChange={(e) => mudar({ tema: e.target.value })}
            placeholder="Ex.: Lançamento do bolo de pote de Natal, 20% de desconto até sexta" /></div>
        <fieldset className="wave-formatos"><legend>Formato do post</legend>
          {([['imagem', 'Imagem'], ['carrossel', 'Carrossel']] as [FormatoPost, string][]).map(([f, nome]) => (
            <button key={f} type="button" className="chip" aria-pressed={formato === f} onClick={() => setFormato(f)}
              style={formato === f ? { background: 'var(--accent)', color: 'var(--accent-ink, #fff)' } : undefined}>{nome}</button>
          ))}
          <button type="button" className="chip" disabled>Vídeo (em breve)</button>
        </fieldset>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            {(['instagram', 'tiktok'] as Rede[]).map((r) => (
              <button key={r} type="button" className="chip" aria-pressed={redes.includes(r)} onClick={() => alternar(r)}
                style={redes.includes(r) ? { background: 'var(--accent)', color: 'var(--accent-ink, #fff)' } : undefined}>{NOMES[r]}</button>
            ))}
            <label className="row" style={{ gap: 6 }}>Posts:
              <input className="input" type="number" min={1} max={10} style={{ width: 72 }} value={quantidade}
                onChange={(e) => setQuantidade(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} /></label>
          </div>
          <Button type="submit" loading={gerando}><Sparkles className="icon" />Criar posts</Button>
        </div>
      </form>

      {plano && (
        <>
          <div className="panel"><h2>Estratégia</h2><p>{plano.estrategia}</p></div>
          <div className="cards-grid">
            {plano.posts.map((p, i) => <CartaoPost key={`${plano.estrategia}-${i}`} id={`nw-arte-${i}`} post={p} negocio={marca.negocio}
              cor={cor} onCor={(c) => { setCor(c); local.gravar('nf.wave.cor', c); }}
              onPost={(novo) => mudar((t) => ({ plano: t.plano && { ...t.plano, posts: t.plano.posts.map((x, n) => (n === i ? novo : x)) } }))}
              agendado={trabalho.agendados.includes(i)} onAgendar={() => onAgendar(p, i)} />)}
          </div>
        </>
      )}
    </>
  );
}

function CartaoPost({ id, post, negocio, cor, onCor, onPost, agendado, onAgendar }: {
  id: string; post: PostGerado; negocio: string; cor: string; onCor: (cor: string) => void; onPost: (p: PostGerado) => void;
  agendado: boolean; onAgendar: () => void;
}) {
  const toast = useToast();
  const texto = `${post.legenda}\n\n${post.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`;
  // A agenda publica um arquivo por post (e, no TikTok, só vídeo): o resto a pessoa baixa e publica pelo aplicativo
  const vaiParaAgenda = post.rede === 'instagram' && post.formato !== 'carrossel';
  return (
    <div className="panel" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}><TagCanal tipo={post.rede} /><span className="tag tag-muted">{post.formato === 'carrossel' ? 'Carrossel' : 'Imagem'}</span>
        {agendado && <span className="tag tag-green"><Check className="icon icon-sm" aria-hidden />Na agenda</span>}</div>
      <h3 style={{ margin: 0 }}>{post.titulo}</h3>
      {!!post.slides?.length && <ArtesPost id={id} slides={post.slides} titulo={post.titulo} negocio={negocio} cor={cor} onCor={onCor}
        onSlides={(slides) => onPost({ ...post, slides })} />}
      <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}><ComMarcadores texto={texto} /></p>
      <p className="card-text" style={{ margin: 0 }}><strong>Foto que combina:</strong> {post.ideia_visual}</p>
      <p className="card-text" style={{ margin: 0 }}><strong>Melhor horário:</strong> {post.melhor_horario}</p>
      <div className="row" style={{ marginTop: 'auto' }}>
        <Button variant="ghost" size="sm" onClick={() => { void navigator.clipboard.writeText(texto); toast('Legenda copiada.'); }}><Copy className="icon" />Copiar legenda</Button>
        {vaiParaAgenda && <Button size="sm" onClick={onAgendar}><CalendarClock className="icon" />{agendado ? 'Agendar outra vez' : 'Agendar'}</Button>}
      </div>
      <p className="card-text" style={{ margin: 0, fontSize: 13 }}>{vaiParaAgenda
        ? 'Para agendar, baixe a imagem e envie na próxima tela.'
        : `Baixe ${post.formato === 'carrossel' ? 'as imagens' : 'a imagem'}, copie a legenda e publique pelo aplicativo do ${NOMES[post.rede]}.`}</p>
    </div>
  );
}

/** A IA escreve "[preço]" quando não sabe um dado: destaca para o dono preencher antes de publicar. */
const MARCADOR = /(\[[^[\]\n]{2,60}\])/;
function ComMarcadores({ texto }: { texto: string }) {
  return <>{texto.split(MARCADOR).map((t, i) => (i % 2 ? <mark key={i} className="wave-marcador">{t}</mark> : t))}</>;
}

// ─── Agenda ─────────────────────────────────────────────────
const STATUS: Record<StatusPost, [string, string]> = {
  agendado: ['Agendado', 'tag-cyan'], publicando: ['Publicando', 'tag-warn'], processando: ['Processando', 'tag-warn'],
  publicado: ['Publicado', 'tag-green'], atrasado: ['Precisa de você', 'tag-warn'], erro: ['Não saiu', 'tag-danger'], cancelado: ['Cancelado', 'tag-muted'],
};

/** Data no formato do <input type="datetime-local"> (horário deste aparelho). */
function paraInput(quando: Date) {
  const d = new Date(quando);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const daquiAUmaHora = () => paraInput(new Date(Date.now() + 3600_000));

function Agenda({ marca, contas, trabalho, mudar }: { marca: Marca; contas: Canal[]; trabalho: Trabalho; mudar: Mudar }) {
  const toast = useToast();
  const { play } = useSound();
  const [posts, setPosts] = useState<PostAgendado[] | null>(null);
  const [erroPosts, setErroPosts] = useState(false);
  const { rede, legenda, hashtags, midia } = trabalho.form;
  const mudarForm = (f: Partial<FormPost>) => mudar((t) => ({ form: { ...t.form, ...f } }));
  const marcador = legenda.match(MARCADOR)?.[0];
  const [conferida, setConferida] = useState(false);
  useEffect(() => setConferida(false), [marcador]);
  const [criador, setCriador] = useState<CriadorTikTok | null>(null);
  const [erroCriador, setErroCriador] = useState('');
  const [opcoesTt, setOpcoesTt] = useState<OpcoesTikTok>(OPCOES_TIKTOK_INICIAIS);
  const [quando, setQuando] = useState(daquiAUmaHora);
  const [ocultar, setOcultar] = useState(marca.ocultar_comentarios);
  const [liberarCom, setLiberarCom] = useState(marca.liberar_com);
  const [salvando, setSalvando] = useState(false);

  const carregar = () => { setErroPosts(false); return api.neuraflow.wave.posts().then(setPosts).catch(() => setErroPosts(true)); };
  useEffect(() => { void carregar(); }, []);
  const conta = (rede === 'tiktok' && criador?.usuario) || contas.find((c) => c.tipo === rede)?.nome || null;
  // Regra do TikTok: consultar a conta antes de mostrar a tela de postar (e de novo a cada vez que ela abre)
  useEffect(() => {
    if (rede !== 'tiktok') return;
    setErroCriador(''); setCriador(null);
    api.neuraflow.wave.criadorTikTok().then(setCriador).catch((e) => setErroCriador((e as Error).message));
  }, [rede]);
  const faltaTt = rede === 'tiktok' ? (criador ? faltaNoTikTok(opcoesTt) : 'Aguarde a sua conta do TikTok carregar.') : null;

  const agendar = async (e: FormEvent) => {
    e.preventDefault();
    let hora = new Date(quando);
    if (hora.getTime() < Date.now()) {
      if (!confirm('Esse horário já passou. Quer publicar agora?')) return;
      hora = new Date();
    }
    if (!midia) { play('error'); toast('Escolha a imagem ou o vídeo do post.', 'error'); return; }
    if (faltaTt) { play('error'); toast(faltaTt, 'error'); return; }
    setSalvando(true);
    try {
      await api.neuraflow.wave.agendar({
        rede, legenda, midia_url: midia.url, tipo_midia: midia.tipo,
        hashtags: hashtags.split(/[\s,]+/).filter(Boolean),
        agendado_para: hora.toISOString(), legenda_conferida: conferida,
        ocultar_comentarios: ocultar,
        liberar_com: rede === 'instagram' && ocultar && liberarCom > 0 ? liberarCom : null,
        tiktok: rede === 'tiktok' ? opcoesTt : null,
      });
      play('submit');
      toast(rede === 'tiktok' ? 'Agendado! Depois de publicado, o TikTok pode levar alguns minutos para mostrar o vídeo no seu perfil.'
        : 'Post agendado!', 'success');
      mudar((t) => ({ form: { ...FORM_VAZIO, rede }, origem: null,
        agendados: trabalho.origem === null ? t.agendados : [...t.agendados, trabalho.origem] }));
      setOpcoesTt(OPCOES_TIKTOK_INICIAIS); void carregar();
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  const cancelar = async (p: PostAgendado) => {
    try { await api.neuraflow.wave.cancelar(p.id); toast('Post cancelado.'); void carregar(); }
    catch (err) { toast((err as Error).message, 'error'); }
  };
  const reagendar = async (p: PostAgendado, hora: Date) => {
    try {
      await api.neuraflow.wave.reagendar(p.id, hora.toISOString());
      toast(hora.getTime() <= Date.now() ? 'Publicando. Pode levar alguns minutos.' : `Marcado para ${dateTime(hora.toISOString())}.`, 'success');
      void carregar();
    } catch (err) { play('error'); toast((err as Error).message, 'error'); }
  };
  const usarDeNovo = (p: PostAgendado) => {
    mudarForm({ rede: p.rede, legenda: p.legenda, hashtags: '', midia: { url: p.midia_url, tipo: p.tipo_midia, previa: p.midia_url } });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Texto e mídia copiados para o formulário. Escolha o novo horário.');
  };

  return (
    <div className="two-col">
      <div className="col-main">
        <form className="panel" onSubmit={agendar}>
          <h2>Agendar um post</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="nw-rede">Rede</label>
              <select id="nw-rede" className="input" value={rede} onChange={(e) => mudarForm({ rede: e.target.value as Rede })}>
                <option value="instagram">Instagram</option><option value="tiktok">TikTok</option></select></div>
            <div className="field"><label htmlFor="nw-quando">Quando</label>
              <input id="nw-quando" className="input" type="datetime-local" required min={paraInput(new Date())} value={quando} onChange={(e) => setQuando(e.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="nw-legenda">Legenda</label>
            <textarea id="nw-legenda" className="textarea" rows={5} required maxLength={2200} value={legenda} onChange={(e) => mudarForm({ legenda: e.target.value })} /></div>
          {marcador && (
            <div className="notice notice-warn"><p>Falta preencher <mark className="wave-marcador">{marcador}</mark> na legenda. A IA deixa assim o que ela não sabe, para não inventar.
              <label className="check-row" style={{ marginTop: 8 }}><input type="checkbox" checked={conferida} onChange={(e) => setConferida(e.target.checked)} />
                <span>Está certo assim, pode publicar com os colchetes</span></label></p></div>
          )}
          <div className="field"><label htmlFor="nw-hashtags">Hashtags</label>
            <input id="nw-hashtags" className="input" value={hashtags} onChange={(e) => mudarForm({ hashtags: e.target.value })} placeholder="#padaria #docesdenatal" /></div>
          <EscolherMidia rede={rede} midia={midia} onMidia={(m) => mudarForm({ midia: m })} maxSegundos={rede === 'tiktok' ? criador?.max_segundos : undefined} />
          {rede === 'tiktok' && <OpcoesTikTokForm criador={criador} erro={erroCriador} valor={opcoesTt} onChange={setOpcoesTt} />}
          {rede === 'instagram' && (
            <label className="check-row">
              <input type="checkbox" checked={ocultar} onChange={(e) => setOcultar(e.target.checked)} />
              <span>Publicar com os comentários escondidos</span>
            </label>
          )}
          {ocultar && rede === 'instagram' && (
            <div className="field"><label htmlFor="nw-liberar">Reabrir os comentários quando passar de quantas curtidas? (0 = só manualmente)</label>
              <input id="nw-liberar" className="input" type="number" min={0} style={{ maxWidth: 160 }} value={liberarCom}
                onChange={(e) => setLiberarCom(Math.max(0, Number(e.target.value) || 0))} /></div>
          )}
          {rede === 'instagram' && (
            <p className="field-hint">Para esconder também o número de curtidas: no app do Instagram, abra o post → ⋯ → “Ocultar número de curtidas”.
              O Instagram não deixa apps fazerem isso.</p>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando} disabled={!midia || Boolean(faltaTt) || Boolean(marcador && !conferida)}><CalendarClock className="icon" />Aprovar e agendar</Button></div>
        </form>
      </div>
      <div className="col-side">
        <PreviaPost rede={rede} conta={conta} midia={midia} legenda={legenda} hashtags={hashtags} />
        <div className="panel">
          <h2>Próximos e recentes</h2>
          {!posts && (erroPosts
            ? <div className="empty"><p>Não conseguimos carregar a sua agenda.</p><Button size="sm" onClick={carregar}>Tentar de novo</Button></div>
            : <div className="skeleton" style={{ height: 120 }} />)}
          {posts && !posts.length && <p className="card-text">Nada agendado ainda.</p>}
          {posts?.map((p) => (
            <div key={p.id} className="wave-post">
              <div>
                <div className="row" style={{ gap: 6 }}><TagCanal tipo={p.rede} />
                  <span className={`tag ${STATUS[p.status]?.[1] || 'tag-muted'}`}>{STATUS[p.status]?.[0] || p.status}</span></div>
                <div className="card-text" style={{ fontSize: 13, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.legenda}</div>
                <div className="card-text" style={{ fontSize: 12 }}>{dateTime(p.publicado_em || p.agendado_para)}</div>
                {p.erro && <div className="card-text" style={{ fontSize: 12, color: 'var(--danger)' }}>{p.erro}</div>}
              </div>
              <AcoesPost post={p} onReagendar={(h) => reagendar(p, h)} onCancelar={() => cancelar(p)} onUsar={() => usarDeNovo(p)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** O que dá para fazer com cada post da lista, conforme o ponto em que ele está. */
function AcoesPost({ post, onReagendar, onCancelar, onUsar }: { post: PostAgendado; onReagendar: (h: Date) => void; onCancelar: () => void; onUsar: () => void }) {
  const [novo, setNovo] = useState<string | null>(null);
  const parado = post.status === 'erro' || post.status === 'atrasado';
  if (!parado && post.status !== 'agendado') {
    return post.status === 'publicado' || post.status === 'cancelado'
      ? <div className="wave-acoes"><Button variant="ghost" size="sm" onClick={onUsar}>Usar de novo</Button></div> : null;
  }
  if (novo !== null) {
    return (
      <form className="wave-acoes" onSubmit={(e) => { e.preventDefault(); onReagendar(new Date(novo)); setNovo(null); }}>
        <input className="input" type="datetime-local" required aria-label="Novo horário" min={paraInput(new Date())} value={novo} onChange={(e) => setNovo(e.target.value)} />
        <Button type="submit" size="sm">Salvar</Button>
        <Button variant="ghost" size="sm" onClick={() => setNovo(null)}>Voltar</Button>
      </form>
    );
  }
  const agora = () => {
    const aviso = /[Cc]onfira/.test(post.erro) ? 'Você já conferiu na rede se este post não saiu? Publicar de novo pode repetir.' : 'Publicar este post agora?';
    if (confirm(aviso)) onReagendar(new Date());
  };
  return (
    <div className="wave-acoes">
      {parado && <Button size="sm" onClick={agora}><Send className="icon icon-sm" />Publicar agora</Button>}
      <Button variant="outline" size="sm" onClick={() => setNovo(daquiAUmaHora())}>Mudar horário</Button>
      <Button variant="ghost" size="sm" onClick={onCancelar}>{parado ? 'Descartar' : 'Cancelar'}</Button>
    </div>
  );
}

// ─── Desempenho ─────────────────────────────────────────────
const num = (v?: number | null) => (typeof v === 'number' ? v.toLocaleString('pt-BR') : '—');

function Desempenho({ onCriar }: { onCriar: () => void }) {
  const toast = useToast();
  const { play } = useSound();
  const [dados, setDados] = useState<DadosDesempenho | null>(null);
  const [erro, setErro] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [analisando, setAnalisando] = useState(false);

  const carregar = () => { setErro(false); api.neuraflow.wave.desempenho().then(setDados).catch(() => setErro(true)); };
  useEffect(carregar, []);

  const atualizar = async () => {
    setAtualizando(true);
    try { setDados(await api.neuraflow.wave.atualizarDesempenho()); toast('Números atualizados.'); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setAtualizando(false); }
  };
  const analisar = async () => {
    setAnalisando(true);
    try {
      const aprendizados = await api.neuraflow.wave.analisar();
      setDados((d) => (d ? { ...d, aprendizados } : d)); play('submit');
      toast('Análise pronta: os próximos posts já usam esses aprendizados.', 'success');
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setAnalisando(false); }
  };
  const comentarios = async (id: string, abertos: boolean) => {
    try {
      await api.neuraflow.wave.comentarios(id, abertos);
      setDados((d) => d && { ...d, posts: d.posts.map((p) => (p.id === id ? { ...p, comentarios: abertos ? 'abertos' : 'ocultos' } : p)) });
      toast(abertos ? 'Comentários abertos.' : 'Comentários escondidos.');
    } catch (err) { toast((err as Error).message, 'error'); }
  };

  if (!dados && erro) return <div className="empty" role="alert"><p>Não conseguimos carregar os seus resultados.</p><Button onClick={carregar}>Tentar de novo</Button></div>;
  if (!dados) return <div className="skeleton" style={{ height: 240 }} />;
  const t = dados.totais;
  const a = dados.aprendizados;
  return (
    <>
      <div className="stats">
        <div className="stat"><b>{num(t.visualizacoes)}</b><span>visualizações</span></div>
        <div className="stat"><b>{num(t.curtidas)}</b><span>curtidas</span></div>
        <div className="stat"><b>{num(t.comentarios)}</b><span>comentários</span></div>
        <div className="stat"><b>{num(t.compartilhamentos)}</b><span>compartilhamentos</span></div>
        <div className="stat"><b>{t.engajamento_medio ?? '—'}</b><span>engajamento médio</span></div>
      </div>

      <div className="panel">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div><h2>O que o público mais gosta</h2>
            <p className="card-text">A Neura compara seus posts e adapta os próximos ao que mais foi visto, curtido e comentado.</p></div>
          <div className="row">
            <Button variant="ghost" onClick={atualizar} loading={atualizando}><RefreshCw className="icon" />Atualizar números</Button>
            <Button onClick={analisar} loading={analisando} disabled={!dados.posts.length}><Sparkles className="icon" />Analisar com IA</Button>
          </div>
        </div>
        {!a && <p className="card-text">Publique alguns posts, atualize os números e clique em “Analisar com IA”.</p>}
        {a && (
          <>
            <p>{a.resumo}</p>
            <div className="form-grid">
              <Lista titulo="Repetir" itens={a.o_que_funciona} />
              <Lista titulo="Evitar" itens={a.o_que_evitar} />
              <Lista titulo="Temas" itens={a.temas_recomendados} />
              <Lista titulo="Formatos" itens={a.formatos_recomendados} />
              <Lista titulo="Instagram" itens={a.estrategia_instagram} />
              <Lista titulo="TikTok (curtidas visíveis)" itens={a.estrategia_tiktok} />
              <Lista titulo="Melhores horários" itens={a.melhores_horarios} />
              <Lista titulo="Próximos passos" itens={a.proximos_passos} />
            </div>
            <div><Button onClick={onCriar}><Sparkles className="icon" />Criar posts com esses aprendizados</Button></div>
          </>
        )}
      </div>

      <div className="panel">
        <h2>Posts publicados</h2>
        {!dados.posts.length && <p className="card-text">Nenhum post publicado ainda.</p>}
        {!!dados.posts.length && (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Post</th><th>Visualizações</th><th>Curtidas</th><th>Coment.</th><th>Compart.</th><th>Salvos</th><th>Engaj.</th><th>Comentários</th></tr></thead>
            <tbody>{dados.posts.map((p) => (
              <tr key={p.id}>
                <td style={{ maxWidth: 280 }}>
                  <div className="row" style={{ gap: 6 }}><TagCanal tipo={p.rede} />
                    {p.metricas.link && <a className="link" href={p.metricas.link} target="_blank" rel="noreferrer"><ExternalLink className="icon icon-sm" /></a>}</div>
                  <div className="card-text" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.legenda}</div>
                  <div className="card-text" style={{ fontSize: 12 }}>{dateTime(p.publicado_em)}</div>
                  {p.erro && <div className="card-text" style={{ fontSize: 12 }}>{p.erro}</div>}
                </td>
                <td>{num(p.metricas.visualizacoes)}</td><td>{num(p.metricas.curtidas)}</td><td>{num(p.metricas.comentarios)}</td>
                <td>{num(p.metricas.compartilhamentos)}</td><td>{num(p.metricas.salvos)}</td><td>{p.engajamento ?? '—'}</td>
                <td>
                  {p.comentarios === 'ocultos'
                    ? <span className="tag tag-warn"><MessageSquareOff className="icon icon-sm" />Ocultos{p.liberar_com ? ` até ${p.liberar_com} curtidas` : ''}</span>
                    : <span className="tag tag-green">Abertos</span>}
                  {p.rede === 'instagram' && (
                    <div><button type="button" className="link" style={{ fontSize: 12.5 }} onClick={() => comentarios(p.id, p.comentarios === 'ocultos')}>
                      {p.comentarios === 'ocultos' ? 'Abrir agora' : 'Esconder'}</button></div>
                  )}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <p className="field-hint">Os números são lidos sozinhos a cada 6 horas. O Instagram pode levar até 48 h para fechar os dados de um post.
          No TikTok, só vídeos públicos têm números pela API.</p>
      </div>
    </>
  );
}

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  if (!itens.length) return null;
  return (
    <div><h3 style={{ fontSize: 15, margin: '0 0 6px' }}>{titulo}</h3>
      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>{itens.map((i) => <li key={i}>{i}</li>)}</ul></div>
  );
}

// ─── Contas ─────────────────────────────────────────────────
function Contas({ contas, erroContas, lerContas }: { contas: Canal[] | null; erroContas: boolean; lerContas: () => Promise<void> }) {
  const toast = useToast();
  const [opcoes, setOpcoes] = useState<OpcoesConexao | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState(false);
  const [indo, setIndo] = useState<Rede | null>(null);

  const lerOpcoes = () => { setErroOpcoes(false); api.neuraflow.conectar.opcoes().then(setOpcoes).catch(() => setErroOpcoes(true)); };
  useEffect(lerOpcoes, []);
  const erro = erroOpcoes || erroContas;
  const tentar = () => { if (erroOpcoes) lerOpcoes(); if (erroContas) void lerContas(); };

  const conectar = async (r: Rede) => {
    if (conectada(r) && !confirm(`Trocar a conta do ${NOMES[r]}? A NeuraWave usa uma conta por rede. Os posts já agendados param e esperam você confirmar o novo horário.`)) return;
    setIndo(r);
    try { window.location.href = (await api.neuraflow.conectar.iniciar(r)).url; }
    catch (err) { toast((err as Error).message, 'error'); setIndo(null); }
  };

  const conectada = (r: Rede) => contas?.find((c) => c.tipo === r);

  const remover = async (c: Canal) => {
    if (!confirm(`Desconectar ${c.nome}? Posts agendados para essa rede vão falhar.`)) return;
    try { await api.neuraflow.canais.remover(c.id); toast('Conta desconectada.'); void lerContas(); }
    catch (err) { toast((err as Error).message, 'error'); }
  };

  return (
    <div className="two-col">
      <div className="col-main">
        {erro && <div className="empty" role="alert"><p>Não conseguimos carregar as suas contas.</p><Button onClick={tentar}>Tentar de novo</Button></div>}
        {!erro && (['instagram', 'tiktok'] as Rede[]).map((r) => (
          <div key={r} className="panel">
            <h2>{NOMES[r]}</h2>
            <p className="card-text">
              {r === 'instagram'
                ? 'Clique, entre com o seu Instagram (conta Profissional: Comercial ou Criador de conteúdo) e autorize. Você volta para cá já conectado.'
                : 'Clique, entre com o seu TikTok e autorize. Você volta para cá já conectado.'}
            </p>
            {r === 'instagram' && contas && !conectada(r) && (
              <details className="card-text" style={{ fontSize: 13.5 }}>
                <summary style={{ cursor: 'pointer', color: 'var(--accent-text)' }}>Minha conta é pessoal. Como mudo para Profissional? (leva 30 segundos)</summary>
                <ol style={{ margin: '8px 0 0 18px', display: 'grid', gap: 4 }}>
                  <li>No app do Instagram, abra o seu perfil e toque em ☰ (menu, no canto de cima).</li>
                  <li>Toque em <strong>Tipo de conta e ferramentas</strong> → <strong>Mudar para conta profissional</strong>.</li>
                  <li>Escolha uma categoria (ex.: Padaria) e depois <strong>Empresa</strong> ou <strong>Criador de conteúdo</strong>. Os dois funcionam.</li>
                  <li>Pronto: volte aqui e clique em Conectar Instagram. Você não perde seguidores nem posts, e é grátis.</li>
                </ol>
              </details>
            )}
            {!opcoes || !contas ? <div className="skeleton" style={{ height: 44 }} aria-label="Carregando" /> : conectada(r)
              ? <div className="row" style={{ gap: 10 }}>
                  <span className={`tag ${conectada(r)!.fora_do_plano ? 'tag-warn' : 'tag-green'} tag-dot`}>Conectado como {conectada(r)!.nome || conectada(r)!.externo_id}</span>
                  {opcoes[r] && <Button variant="ghost" size="sm" onClick={() => conectar(r)} loading={indo === r}>Trocar conta</Button>}
                </div>
              : opcoes[r]
                ? <div><Button onClick={() => conectar(r)} loading={indo === r}>Conectar {NOMES[r]}</Button></div>
                : <div className="notice notice-warn"><p>A conexão com o {NOMES[r]} está sendo liberada e chega em breve.</p></div>}
          </div>
        ))}
        <p className="card-text" style={{ fontSize: 13 }}>
          A NeuraField nunca vê a sua senha: o login acontece no próprio site da rede, e você pode desconectar quando quiser.
        </p>
      </div>
      <div className="col-side">
        <div className="panel">
          <h2>Contas conectadas</h2>
          {!contas && (erroContas ? <p className="card-text">Não conseguimos ver as suas contas agora.</p>
            : <div className="skeleton" style={{ height: 60 }} aria-label="Carregando as contas" />)}
          {contas && !contas.length && <p className="card-text">Nenhuma conta ainda.</p>}
          {contas?.map((c) => (
            <div key={c.id} className="list-row">
              <div style={{ flex: 1 }}><TagCanal tipo={c.tipo} /><div><strong>{c.nome || c.externo_id}</strong></div>
                <div className="card-text" style={{ fontSize: 12.5 }}>Desde {date(c.criado_em)}</div>
                {c.fora_do_plano && <ForaDoPlano />}</div>
              <Button variant="ghost" size="sm" onClick={() => remover(c)}>Desconectar</Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Perfil da marca ────────────────────────────────────────
function PerfilMarca({ marca, trabalho, mudar, onSalvo }: { marca: Marca; trabalho: Trabalho; mudar: Mudar; onSalvo: (m: Marca) => void }) {
  const toast = useToast();
  const m = trabalho.marca ?? marca;
  const setM = (nova: Marca) => mudar({ marca: JSON.stringify(nova) === JSON.stringify(marca) ? null : nova });
  const [recuperado, setRecuperado] = useState(trabalho.marca !== null);
  useEffect(() => { if (!trabalho.marca) setRecuperado(false); }, [trabalho.marca]);
  const [salvando, setSalvando] = useState(false);
  const campo = (k: keyof Marca) => (e: { target: { value: string } }) => setM({ ...m, [k]: e.target.value });

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try { onSalvo(await api.neuraflow.preferencias.salvar('neurawave', m)); mudar((t) => (t.marca === trabalho.marca ? { marca: null } : {})); toast('Perfil da marca salvo.', 'success'); }
    catch (err) { toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  return (
    <form className="panel" onSubmit={salvar}>
      <div><h2>Sua marca</h2><p className="card-text">A IA usa isso em todos os posts. Preencha uma vez e ajuste quando quiser.</p></div>
      {recuperado && trabalho.marca && <AvisoRascunho onDescartar={() => mudar({ marca: null })} />}
      <div className="form-grid">
        <div className="field"><label htmlFor="nm-negocio">Nome do negócio</label>
          <input id="nm-negocio" className="input" required maxLength={120} value={m.negocio} onChange={campo('negocio')} /></div>
        <div className="field"><label htmlFor="nm-segmento">Segmento</label>
          <input id="nm-segmento" className="input" maxLength={120} value={m.segmento} onChange={campo('segmento')} placeholder="Ex.: confeitaria artesanal" /></div>
        <div className="field"><label htmlFor="nm-publico">Público</label>
          <input id="nm-publico" className="input" maxLength={300} value={m.publico} onChange={campo('publico')} placeholder="Ex.: famílias do bairro, 25 a 45 anos" /></div>
        <div className="field"><label htmlFor="nm-objetivo">Objetivo</label>
          <input id="nm-objetivo" className="input" maxLength={200} value={m.objetivo} onChange={campo('objetivo')} /></div>
        <div className="field"><label htmlFor="nm-tom">Tom de voz</label>
          <input id="nm-tom" className="input" maxLength={200} value={m.tom} onChange={campo('tom')} /></div>
        <div className="field"><label htmlFor="nm-evitar">Evitar</label>
          <input id="nm-evitar" className="input" maxLength={300} value={m.evitar} onChange={campo('evitar')} placeholder="Ex.: gírias, falar de concorrentes" /></div>
      </div>
      <div className="setting-row">
        <div><strong>Fase de lançamento</strong>
          <p className="card-text" style={{ margin: 0 }}>Novos posts já saem com os comentários escondidos, enquanto a conta cresce.</p></div>
        <Switch checked={m.ocultar_comentarios} onChange={(v) => setM({ ...m, ocultar_comentarios: v })} label="Fase de lançamento" />
      </div>
      {m.ocultar_comentarios && (
        <div className="field"><label htmlFor="nm-liberar">Instagram: reabrir comentários a partir de quantas curtidas? (0 = só manualmente)</label>
          <input id="nm-liberar" className="input" type="number" min={0} style={{ maxWidth: 160 }} value={m.liberar_com}
            onChange={(e) => setM({ ...m, liberar_com: Math.max(0, Number(e.target.value) || 0) })} /></div>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando}>Salvar perfil</Button></div>
    </form>
  );
}
