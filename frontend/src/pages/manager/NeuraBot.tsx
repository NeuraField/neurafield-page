/** NeuraBot no NeuraManager: configurar o atendente, testar, conectar canais e ver as conversas. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Send, UserRound } from 'lucide-react';
import { ChatNoSite } from '../../components/manager/ChatNoSite';
import { ConectarWhatsApp } from '../../components/manager/ConectarWhatsApp';
import { ProdutoPage, TagCanal } from '../../components/manager/ProdutoPage';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { date } from '../../lib/format';
import type { Canal, ConfigBot, Conversa, Mensagem, OpcoesConexao } from '../../lib/neuraflow';

const ABAS = [
  { id: 'config', label: 'Configuração' },
  { id: 'testar', label: 'Testar o bot' },
  { id: 'canais', label: 'Canais' },
  { id: 'conversas', label: 'Conversas' },
] as const;
type Aba = (typeof ABAS)[number]['id'];

export default function NeuraBot() {
  const [aba, setAba] = useState<Aba>('config');
  return (
    <ProdutoPage slug="neurabot" nome="NeuraBot" abas={ABAS} aba={aba} onAba={setAba}
      subtitulo="Seu atendente com IA: responde clientes no seu site, no WhatsApp e no Telegram.">
      {aba === 'config' && <Configuracao onPronto={() => setAba('testar')} />}
      {aba === 'testar' && <Testar />}
      {aba === 'canais' && <Canais />}
      {aba === 'conversas' && <Conversas />}
    </ProdutoPage>
  );
}

// ─── Configuração ───────────────────────────────────────────
function Configuracao({ onPronto }: { onPronto: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const { play } = useSound();
  const [cfg, setCfg] = useState<ConfigBot | null>(null);
  const [regras, setRegras] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    api.neuraflow.bot.config()
      .then((c) => { setCfg(c); setRegras(c.regras.join('\n')); })
      .catch((e: ApiError) => {
        if (e.status !== 404) toast(e.message, 'error');
        setCfg({ nome_negocio: '', nome_atendente: 'Neura', segmento: '', tom: 'cordial, claro e objetivo',
          base_conhecimento: '', regras: [], contato_humano: '' });
      });
  }, [toast, user?.id]);

  if (!cfg) return <div className="skeleton" style={{ height: 320 }} />;
  const campo = (k: keyof ConfigBot) => (e: { target: { value: string } }) => setCfg({ ...cfg, [k]: e.target.value });

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const novo = await api.neuraflow.bot.salvar({ ...cfg, regras: regras.split('\n').map((r) => r.trim()).filter(Boolean) });
      setCfg(novo); play('submit'); toast('Atendente salvo. Faça um teste!', 'success'); onPronto();
    } catch (err) { play('error'); toast((err as Error).message, 'error'); } finally { setSalvando(false); }
  };

  return (
    <form className="panel" onSubmit={salvar}>
      <div><h2>Seu atendente</h2>
        <p className="card-text">Conte ao bot sobre o seu negócio. Ele só responde com o que estiver aqui e nunca inventa preço ou prazo.</p></div>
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
          <textarea id="nb-regras" className="textarea" rows={4} value={regras} onChange={(e) => setRegras(e.target.value)}
            placeholder={'Não dar desconto sem falar com o gerente\nSempre oferecer a entrega'} /></div>
        <div className="field"><label htmlFor="nb-humano">Como o cliente fala com uma pessoa</label>
          <textarea id="nb-humano" className="textarea" rows={4} maxLength={300} value={cfg.contato_humano} onChange={campo('contato_humano')}
            placeholder="Ex.: WhatsApp (11) 90000-0000, de seg a sex, das 8h às 18h" /></div>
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
        <p className="card-text">É exatamente o que seus clientes vão receber no site, no WhatsApp e no Telegram.</p></div>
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
  const [canais, setCanais] = useState<Canal[]>([]);
  const [token, setToken] = useState('');
  const [conectando, setConectando] = useState(false);

  const carregar = () => api.neuraflow.canais.listar()
    .then((l) => setCanais(l.filter((c) => c.tipo === 'telegram' || c.tipo === 'whatsapp')))
    .catch((e) => toast(e.message, 'error'));
  useEffect(() => {
    api.neuraflow.conectar.opcoes().then(setOpcoes).catch((e) => toast(e.message, 'error'));
    void carregar();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          {opcoes?.whatsapp.disponivel ? (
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
          {!canais.length && <p className="card-text">Nenhum canal ainda.</p>}
          {canais.map((c) => (
            <div key={c.id} className="list-row">
              <div style={{ flex: 1 }}><TagCanal tipo={c.tipo} /><div><strong>{c.nome || c.externo_id}</strong></div>
                <div className="card-text" style={{ fontSize: 12.5 }}>Desde {date(c.criado_em)}</div></div>
              <Button variant="ghost" size="sm" onClick={() => remover(c)}>Desconectar</Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Conversas ──────────────────────────────────────────────
function Conversas() {
  const toast = useToast();
  const [lista, setLista] = useState<Conversa[] | null>(null);
  const [aberta, setAberta] = useState<{ id: string; mensagens: Mensagem[] } | null>(null);

  useEffect(() => { api.neuraflow.bot.conversas().then(setLista).catch((e) => toast(e.message, 'error')); }, [toast]);

  const abrir = async (id: string) => {
    try { const r = await api.neuraflow.bot.conversa(id); setAberta({ id, mensagens: r.mensagens }); }
    catch (err) { toast((err as Error).message, 'error'); }
  };
  const origem = (id: string) => ({ site: 'Seu teste', widget: 'Chat do seu site', telegram: 'Telegram', whatsapp: 'WhatsApp' }[id.split(':')[0]] || id);

  return (
    <div className="two-col">
      <div className="col-main"><div className="panel">
        <h2>Conversas recentes</h2>
        {!lista && <div className="skeleton" style={{ height: 120 }} />}
        {lista && !lista.length && <p className="card-text">Quando os clientes falarem com o bot, as conversas aparecem aqui.</p>}
        {lista?.map((c) => (
          <button key={c.conversa_id} type="button" className="list-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => abrir(c.conversa_id)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}><strong>{origem(c.conversa_id)}</strong>
                {c.transferida && <span className="tag tag-warn">Pediu humano</span>}</div>
              <div className="card-text" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.ultima_mensagem}</div>
            </div>
            <span className="card-text" style={{ fontSize: 12 }}>{c.mensagens} msgs · {date(c.atualizado_em)}</span>
          </button>
        ))}
      </div></div>
      <div className="col-side"><div className="panel">
        <h2>Conversa</h2>
        {!aberta && <p className="card-text">Escolha uma conversa para ler.</p>}
        {aberta?.mensagens.map((m, i) => (
          <div key={i} style={{ padding: '8px 0', borderTop: i ? '1px solid var(--border)' : undefined }}>
            <strong style={{ fontSize: 12.5 }}>{m.role === 'user' ? 'Cliente' : 'Bot'}</strong>
            <p style={{ whiteSpace: 'pre-wrap', margin: '2px 0 0' }}>{m.content}</p>
            {m.transferir && <span className="tag tag-warn">Pediu humano</span>}
          </div>
        ))}
      </div></div>
    </div>
  );
}
