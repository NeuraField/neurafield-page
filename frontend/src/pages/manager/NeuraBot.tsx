/** NeuraBot no NeuraManager: configurar o atendente, testar, conectar canais e ver as conversas. */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Send, UserRound } from 'lucide-react';
import { ChatNoSite } from '../../components/manager/ChatNoSite';
import { ConectarWhatsApp } from '../../components/manager/ConectarWhatsApp';
import { ConversasBot } from '../../components/manager/ConversasBot';
import { AvisoRascunho, ForaDoPlano, ProdutoPage, TagCanal } from '../../components/manager/ProdutoPage';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { date } from '../../lib/format';
import { sessao } from '../../lib/guardado';
import type { Canal, ConfigBot, OpcoesConexao } from '../../lib/neuraflow';

const ABAS = [
  { id: 'config', label: 'Configuração' },
  { id: 'testar', label: 'Testar o bot' },
  { id: 'canais', label: 'Canais' },
  { id: 'conversas', label: 'Conversas' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

export default function NeuraBot() {
  const [params, setParams] = useSearchParams();
  const conversa = params.get('conversa');      // os avisos abrem direto na conversa
  const pedida = ABAS.find((a) => a.id === params.get('aba'))?.id;
  const [aba, setAba] = useState<Aba>(conversa ? 'conversas' : pedida ?? 'config');
  useEffect(() => { if (conversa) setAba('conversas'); else if (pedida) setAba(pedida); }, [conversa, pedida]);
  const trocarAba = (a: Aba) => { setAba(a); if (conversa || pedida) setParams({}, { replace: true }); };
  return (
    <ProdutoPage slug="neurabot" nome="NeuraBot" abas={ABAS} aba={aba} onAba={trocarAba}
      subtitulo="Seu atendente com IA: responde clientes no seu site e no Telegram.">
      {aba === 'config' && <Configuracao onPronto={() => trocarAba('testar')} />}
      {aba === 'testar' && <Testar />}
      {aba === 'canais' && <Canais />}
      {aba === 'conversas' && <ConversasBot onConfigurar={() => trocarAba('config')} />}
    </ProdutoPage>
  );
}

// ─── Configuração ───────────────────────────────────────────
const EM_BRANCO: ConfigBot = { nome_negocio: '', nome_atendente: 'Neura', segmento: '', tom: 'cordial, claro e objetivo',
  base_conhecimento: '', regras: [], contato_humano: '' };

/** O formulário aberto. As regras ficam como texto, uma por linha. `base` = o que estava salvo quando ela começou a mudar. */
interface FormBot { cfg: ConfigBot; regras: string; base: string }
const listaDeRegras = (texto: string) => texto.split('\n').map((r) => r.trim()).filter(Boolean);
const paraForm = (c: ConfigBot): FormBot => ({ cfg: c, regras: c.regras.join('\n'), base: resumo(c) });
/** Para comparar duas configurações sem depender da ordem dos campos. */
function resumo(c: ConfigBot, regras = c.regras) {
  return JSON.stringify([c.nome_negocio, c.nome_atendente, c.segmento, c.tom, c.base_conhecimento, regras, c.contato_humano]);
}
const mudou = (f: FormBot, salvo: ConfigBot) => resumo(f.cfg, listaDeRegras(f.regras)) !== resumo(salvo);
function lerRascunho(chave: string, salvo: ConfigBot): FormBot | null {
  try {
    const r = JSON.parse(sessao.ler(chave) || 'null') as FormBot | null;
    return r && mudou(r, salvo) ? r : null;
  } catch { return null; }
}

function Configuracao({ onPronto }: { onPronto: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const { play } = useSound();
  const chave = `nf.bot.${user?.id ?? ''}`;
  const [salvo, setSalvo] = useState<ConfigBot | null>(null);
  const [form, setForm] = useState<FormBot | null>(null);
  const [recuperado, setRecuperado] = useState(false);
  const atual = useRef<FormBot | null>(null);     // para saber se ela continuou digitando enquanto salvava
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => {
    const abrir = (c: ConfigBot) => {
      const rascunho = lerRascunho(chave, c);
      if (!rascunho) sessao.apagar(chave);
      atual.current = rascunho ?? paraForm(c);
      setSalvo(c); setForm(atual.current); setRecuperado(!!rascunho);
    };
    setErro(''); setForm(null);
    api.neuraflow.bot.config().then(abrir)
      // Só o 404 quer dizer "ainda não configurou". Em qualquer outra falha, mostrar o formulário vazio faria o cliente
      // salvar por cima do que ele já tem.
      .catch((e: ApiError) => { if (e.status === 404) abrir(EM_BRANCO); else setErro(e.message); });
  }, [chave]);
  useEffect(carregar, [carregar]);

  if (erro) {
    return (
      <div className="panel" role="alert"><h2>Não consegui abrir a sua configuração</h2>
        <p className="card-text">{erro} O que você já salvou continua guardado e o bot segue usando.</p>
        <div><Button variant="ghost" size="sm" onClick={carregar}>Tentar de novo</Button></div></div>
    );
  }
  if (!form || !salvo) return <div className="skeleton" style={{ height: 320 }} aria-label="Carregando a configuração" />;
  const { cfg, regras } = form;
  const mudar = (f: FormBot) => {
    atual.current = f; setForm(f);
    if (mudou(f, salvo)) sessao.gravar(chave, JSON.stringify(f)); else { sessao.apagar(chave); setRecuperado(false); }
  };
  const campo = (k: keyof ConfigBot) => (e: { target: { value: string } }) => mudar({ ...form, cfg: { ...cfg, [k]: e.target.value } });

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const novo = await api.neuraflow.bot.salvar({ ...cfg, regras: listaDeRegras(regras) });
      setSalvo(novo); play('submit');
      if (atual.current && atual.current !== form) {       // escreveu mais durante o envio: continua aqui, com o que falta salvar
        atual.current = { ...atual.current, base: resumo(novo) };
        setForm(atual.current); sessao.gravar(chave, JSON.stringify(atual.current));
        toast('Atendente salvo. O que você escreveu depois ainda falta salvar.', 'success');
        return;
      }
      atual.current = paraForm(novo); setForm(atual.current); setRecuperado(false); sessao.apagar(chave);
      toast('Atendente salvo. Faça um teste!', 'success'); onPronto();
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  return (
    <form className="panel" onSubmit={salvar}>
      <div><h2>Seu atendente</h2>
        <p className="card-text">Conte ao bot sobre o seu negócio. Ele só responde com o que estiver aqui e nunca inventa preço ou prazo.</p></div>
      {recuperado && (
        <AvisoRascunho onDescartar={() => mudar(paraForm(salvo))}>
          {form.base !== resumo(salvo) && 'A configuração salva mudou depois que você começou a escrever, talvez em outro aparelho. Se você salvar agora, vale o que está abaixo.'}
        </AvisoRascunho>
      )}
      <div className="form-grid">
        <div className="field"><label htmlFor="nb-nome">Nome do negócio</label>
          <input id="nb-nome" className="input" required maxLength={120} value={cfg.nome_negocio} onChange={campo('nome_negocio')}
            placeholder="Ex.: Padaria Pão Quente" /></div>
        <div className="field"><label htmlFor="nb-atendente">Nome do atendente</label>
          <input id="nb-atendente" className="input" maxLength={60} value={cfg.nome_atendente} onChange={campo('nome_atendente')} /></div>
        <div className="field"><label htmlFor="nb-segmento">Segmento</label>
          <input id="nb-segmento" className="input" maxLength={120} value={cfg.segmento} onChange={campo('segmento')}
            placeholder="Ex.: padaria e confeitaria" /></div>
        <div className="field"><label htmlFor="nb-tom">Jeito de falar</label>
          <input id="nb-tom" className="input" maxLength={200} value={cfg.tom} onChange={campo('tom')} /></div>
      </div>
      <div className="field"><label htmlFor="nb-base">O que o bot precisa saber</label>
        <textarea id="nb-base" className="textarea" rows={10} maxLength={60000} value={cfg.base_conhecimento} onChange={campo('base_conhecimento')}
          placeholder={'Horários, endereço, produtos e preços, formas de pagamento, entrega, trocas, perguntas frequentes...\nEx.: Bolo de chocolate (1 kg): R$ 45. Encomendas com 24 h de antecedência.'} />
        <span className="field-hint">Escreva do seu jeito, como explicaria para um funcionário novo.</span></div>
      <div className="form-grid">
        <div className="field"><label htmlFor="nb-regras">Regras (uma por linha)</label>
          <textarea id="nb-regras" className="textarea" rows={4} value={regras} onChange={(e) => mudar({ ...form, regras: e.target.value })}
            placeholder={'Não dar desconto sem falar com o gerente\nSempre oferecer a entrega'} /></div>
        <div className="field"><label htmlFor="nb-humano">Como o cliente fala com uma pessoa</label>
          <textarea id="nb-humano" className="textarea" rows={4} maxLength={300} value={cfg.contato_humano} onChange={campo('contato_humano')}
            placeholder="Ex.: WhatsApp (11) 90000-0000, de seg a sex, das 8h às 18h" />
          <span className="field-hint">O bot passa este contato quando alguém pede uma pessoa. No Telegram e no WhatsApp, você
            também responde pela aba Conversas.</span></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><Button type="submit" loading={salvando}>Salvar atendente</Button></div>
    </form>
  );
}

// ─── Testar ─────────────────────────────────────────────────
function Testar() {
  const toast = useToast();
  const [msgs, setMsgs] = useState<{ de: 'voce' | 'bot'; texto: string; humano?: string }[]>([]);
  const [texto, setTexto] = useState('');
  const [conversa, setConversa] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'nearest' }); }, [msgs]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const m = texto.trim();
    if (!m) return;
    setTexto(''); setMsgs((l) => [...l, { de: 'voce', texto: m }]); setEnviando(true);
    try {
      const r = await api.neuraflow.bot.chat(m, conversa);
      setConversa(r.conversa_id);
      setMsgs((l) => [...l, { de: 'bot', texto: r.resposta, humano: r.transferir_para_humano ? r.motivo_transferencia : undefined }]);
    } catch (err) { toast((err as Error).message, 'error'); } finally { setEnviando(false); }
  };

  return (
    <div className="panel">
      <div className="row-between"><div><h2>Teste como se fosse um cliente</h2>
        <p className="card-text">É exatamente o que seus clientes vão receber no seu site e no Telegram.</p></div>
        <Button variant="ghost" size="sm" onClick={() => { setMsgs([]); setConversa(undefined); }}>Nova conversa</Button></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 260, maxHeight: 460, overflowY: 'auto',
        padding: 14, border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg-surface)' }}>
        {!msgs.length && <p className="card-text" style={{ margin: 'auto' }}>Mande um "oi" ou pergunte um preço.</p>}
        {msgs.map((m, i) => (
          <div key={i} style={{ alignSelf: m.de === 'voce' ? 'flex-end' : 'flex-start', maxWidth: '78%' }}>
            <div style={{ padding: '9px 13px', borderRadius: 12, whiteSpace: 'pre-wrap',
              background: m.de === 'voce' ? 'var(--accent)' : 'var(--bg-card)', color: m.de === 'voce' ? 'var(--accent-ink, #fff)' : 'var(--text)',
              border: m.de === 'bot' ? '1px solid var(--border)' : undefined }}>{m.texto}</div>
            {m.humano !== undefined && (
              <span className="tag tag-warn" style={{ marginTop: 6 }}><UserRound className="icon icon-sm" />
                Passaria para um humano{m.humano ? `: ${m.humano}` : ''}</span>
            )}
          </div>
        ))}
        {enviando && <div className="card-text">digitando…</div>}
        <div ref={fim} />
      </div>
      <form className="row" onSubmit={enviar}>
        <input className="input" style={{ flex: 1 }} aria-label="Mensagem" maxLength={4000} value={texto}
          onChange={(e) => setTexto(e.target.value)} placeholder="Escreva como um cliente..." />
        <Button type="submit" loading={enviando}><Send className="icon" />Enviar</Button>
      </form>
    </div>
  );
}

// ─── Canais ─────────────────────────────────────────────────
function Canais() {
  const toast = useToast();
  const { play } = useSound();
  const [opcoes, setOpcoes] = useState<OpcoesConexao | null>(null);
  const [canais, setCanais] = useState<Canal[] | null>(null);
  const [erro, setErro] = useState('');
  const [token, setToken] = useState('');
  const [conectando, setConectando] = useState(false);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const [o, l] = await Promise.all([api.neuraflow.conectar.opcoes(), api.neuraflow.canais.listar()]);
      setOpcoes(o); setCanais(l.filter((c) => c.tipo === 'telegram' || c.tipo === 'whatsapp'));
    } catch (e) { setErro((e as Error).message); }
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);

  const conectarTelegram = async (e: FormEvent) => {
    e.preventDefault();
    setConectando(true);
    try {
      const c = await api.neuraflow.bot.conectarTelegram(token.trim());
      setToken(''); play('submit'); toast(`Telegram conectado: ${c.nome}`, 'success'); void carregar();
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setConectando(false); }
  };

  const remover = async (c: Canal) => {
    if (!confirm(`Desconectar ${c.nome || c.tipo}? O bot para de responder por ele.`)) return;
    try { await api.neuraflow.canais.remover(c.id); toast('Canal desconectado.'); void carregar(); }
    catch (err) { toast((err as Error).message, 'error'); }
  };

  return (
    <div className="two-col">
      <div className="col-main">
        <ChatNoSite />
        <div className="panel">
          <h2>WhatsApp</h2>
          <p className="card-text">Clique, entre com o Facebook da sua empresa e escolha o número. Leva cerca de 2 minutos.</p>
          {!opcoes ? !erro && <div className="skeleton" style={{ height: 44 }} aria-label="Carregando" /> : opcoes.whatsapp.disponivel ? (
            <ConectarWhatsApp appId={opcoes.whatsapp.app_id} configId={opcoes.whatsapp.config_id}
              onConectado={(c) => { play('submit'); toast(`WhatsApp conectado: ${c.nome}`, 'success'); void carregar(); }}
              onErro={(m) => { play('error'); toast(m, 'error'); }} />
          ) : (
            <div className="notice notice-warn"><p>A conexão do WhatsApp em um clique está sendo liberada pela Meta e chega em breve.</p></div>
          )}
        </div>

        <form className="panel" onSubmit={conectarTelegram}>
          <h2>Telegram</h2>
          <ol className="locked-steps" style={{ textAlign: 'left' }}>
            <li>Abra o <a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">@BotFather <ExternalLink className="icon icon-sm" /></a> no Telegram</li>
            <li>Envie <span className="code">/newbot</span> e escolha um nome e um usuário para o seu bot</li>
            <li>Copie o código que ele mandar (parece com <span className="code">123456:ABC...</span>) e cole abaixo</li>
          </ol>
          {opcoes && !opcoes.telegram && (
            <div className="notice notice-warn"><p>O servidor da NeuraFlow ainda não tem endereço público: a conexão do Telegram fica disponível quando ele for publicado.</p></div>
          )}
          <div className="row">
            <input className="input" style={{ flex: 1 }} aria-label="Código do BotFather" required value={token}
              onChange={(e) => setToken(e.target.value)} placeholder="Cole aqui o código do BotFather" autoComplete="off" />
            <Button type="submit" loading={conectando} disabled={opcoes?.telegram === false}>Conectar</Button>
          </div>
        </form>
      </div>
      <div className="col-side">
        <div className="panel">
          <h2>Conectados</h2>
          {erro && (
            <div role="alert"><p className="card-text">Não consegui ver os seus canais. {erro}</p>
              <Button variant="ghost" size="sm" onClick={() => void carregar()} style={{ marginTop: 10 }}>Tentar de novo</Button></div>
          )}
          {!canais && !erro && <div className="skeleton" style={{ height: 60 }} aria-label="Carregando canais" />}
          {canais && !canais.length && <p className="card-text">Nenhum canal ainda.</p>}
          {canais?.map((c) => (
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
