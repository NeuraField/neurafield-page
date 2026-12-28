/**
 * NeuraBot → Conversas: quem falou com o bot, quem está esperando uma pessoa, e a resposta do dono pelo painel.
 * A conversa aberta fica no endereço (?conversa=...): é por ele que os avisos e o botão "voltar" do celular chegam aqui.
 */
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ExternalLink, Send } from 'lucide-react';
import { Button } from '../ui/Button';
import { ChipGroup } from '../ui/ChipGroup';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import type { Conversa, ConversaAberta, Mensagem, SituacaoConversa } from '../../lib/neuraflow';

const ATUALIZAR_MS = 15_000;
const CANAIS = { site: 'Seu teste', widget: 'Chat do seu site', telegram: 'Telegram', whatsapp: 'WhatsApp' };
const ANONIMO = { site: 'Você, testando', widget: 'Visitante do site', telegram: 'Cliente do Telegram', whatsapp: 'Cliente do WhatsApp' };
const QUEM: Record<Mensagem['role'], string> = { user: 'Cliente', assistant: 'Bot', humano: 'Você', aviso: 'Bot (resposta pronta)' };

const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaHora = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const quando = (iso: string) => {
  const d = new Date(iso);
  return (d.toDateString() === new Date().toDateString() ? hora : diaHora).format(d);
};

/** 5511988887777 → (11) 98888-7777 */
const telefone = (n: string) => {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${n}`;
};
const contato = (c: SituacaoConversa) => (c.canal === 'whatsapp' && c.contato ? telefone(c.contato) : c.contato);
const nome = (c: SituacaoConversa) => c.nome || contato(c) || ANONIMO[c.canal];

/** Chama `fn` de tempos em tempos, só com a aba do navegador à vista. */
function useDeTempoEmTempo(fn: () => void) {
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') fn(); }, ATUALIZAR_MS);
    return () => clearInterval(t);
  }, [fn]);
}

export function ConversasBot({ onConfigurar }: { onConfigurar: () => void }) {
  const [params, setParams] = useSearchParams();
  const aberta = params.get('conversa');
  const [lista, setLista] = useState<Conversa[] | null>(null);
  const [erro, setErro] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'esperando'>('todas');
  // O que ela está escrevendo em cada conversa: fica aqui para não sumir ao abrir outra
  const [textos, setTextos] = useState<Record<string, string>>({});

  const atualizar = useCallback(() => {
    api.neuraflow.bot.conversas().then((l) => { setLista(l); setErro(''); }).catch(() => { /* fica a lista que já está na tela */ });
  }, []);
  const carregar = useCallback(() => { setErro(''); api.neuraflow.bot.conversas().then(setLista).catch((e: Error) => setErro(e.message)); }, []);
  useEffect(carregar, [carregar]);
  useDeTempoEmTempo(atualizar);

  const esperando = lista?.filter((c) => c.esperando) ?? [];
  const visiveis = filtro === 'esperando' ? esperando : [...esperando, ...(lista?.filter((c) => !c.esperando) ?? [])];

  return (
    <div className="bot-inbox" data-aberta={aberta ? true : undefined}>
      <section className="panel bot-lista" aria-label="Lista de conversas">
        <h2>Conversas</h2>
        {!lista && !erro && <div className="skeleton" style={{ height: 180 }} aria-label="Carregando conversas" />}
        {!lista && erro && (
          <div role="alert"><p className="card-text">Não consegui carregar as conversas. {erro}</p>
            <Button variant="ghost" size="sm" onClick={carregar} style={{ marginTop: 10 }}>Tentar de novo</Button></div>
        )}
        {lista && !lista.length && (
          <p className="card-text">Nenhuma conversa ainda. Quando um cliente falar com o bot, ela aparece aqui.</p>
        )}
        {lista && lista.length > 0 && (
          <ChipGroup segmented label="Mostrar" value={filtro} onChange={setFiltro}
            options={[{ value: 'todas', label: 'Todas' }, { value: 'esperando', label: `Esperando você (${esperando.length})` }]} />
        )}
        {filtro === 'esperando' && lista && lista.length > 0 && !esperando.length && (
          <p className="card-text">Ninguém está esperando por você.</p>
        )}
        {visiveis.length > 0 && (
          <ul>
            {visiveis.map((c) => (
              <li key={c.conversa_id}>
                <button type="button" className="bot-conversa" aria-current={c.conversa_id === aberta || undefined}
                  onClick={() => setParams({ conversa: c.conversa_id })}>
                  <span className="bot-conversa-topo"><strong>{nome(c)}</strong><time dateTime={c.atualizado_em}>{quando(c.atualizado_em)}</time></span>
                  <span className="bot-conversa-texto">{c.ultima_mensagem}</span>
                  <span className="bot-conversa-topo"><span>{CANAIS[c.canal]}</span><Situacao c={c} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel bot-aberta" aria-label="Conversa aberta">
        {aberta
          ? <Aberta key={aberta} id={aberta} texto={textos[aberta] ?? ''}
              onTexto={(novo) => setTextos((t) => ({ ...t, [aberta]: novo(t[aberta] ?? '') }))} onMudou={atualizar} onVoltar={() => setParams({})} onConfigurar={onConfigurar} />
          : <p className="card-text">Escolha uma conversa para ler e responder.</p>}
      </section>
    </div>
  );
}

function Situacao({ c }: { c: SituacaoConversa }) {
  if (c.esperando) return <span className="tag tag-warn">Esperando você</span>;
  if (c.status === 'humano') return <span className="tag tag-cyan">Com você</span>;
  return null;
}

function Aberta({ id, texto, onTexto, onMudou, onVoltar, onConfigurar }:
  { id: string; texto: string; onTexto: (novo: (atual: string) => string) => void; onMudou: () => void; onVoltar: () => void; onConfigurar: () => void }) {
  const toast = useToast();
  const [c, setC] = useState<ConversaAberta | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState<'enviar' | 'resolver' | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const mensagens = useRef<HTMLDivElement>(null);

  const carregar = useCallback(() => { setErro(''); api.neuraflow.bot.conversa(id).then(setC).catch((e: Error) => setErro(e.message)); }, [id]);
  const atualizar = useCallback(() => {
    // Uma busca que saiu antes do envio pode chegar depois dele: a tela não volta para trás
    api.neuraflow.bot.conversa(id).then((n) => setC((a) => (a && n.mensagens.length < a.mensagens.length ? a : n)))
      .catch(() => { /* fica o que já está na tela */ });
  }, [id]);
  useEffect(carregar, [carregar]);
  useDeTempoEmTempo(atualizar);

  const pronta = c !== null;
  useEffect(() => { if (pronta) titulo.current?.focus(); }, [pronta]);
  const total = c?.mensagens.length;
  useEffect(() => { const el = mensagens.current; if (el) el.scrollTop = el.scrollHeight; }, [total]);

  const voltar = <Button variant="text" size="sm" className="bot-voltar" onClick={onVoltar}><ArrowLeft className="icon" />Todas as conversas</Button>;
  if (!c) {
    return erro
      ? <>{voltar}<div role="alert"><p className="card-text">Não consegui abrir esta conversa. {erro}</p>
          <Button variant="ghost" size="sm" onClick={carregar} style={{ marginTop: 10 }}>Tentar de novo</Button></div></>
      : <>{voltar}<div className="skeleton" style={{ height: 320 }} aria-label="Carregando a conversa" /></>;
  }

  const agir = async (qual: 'enviar' | 'resolver', chamada: Promise<ConversaAberta>, aviso: string) => {
    setOcupado(qual);
    try { setC(await chamada); toast(aviso, 'success'); onMudou(); return true; }
    catch (e) { toast((e as Error).message, 'error'); atualizar(); return false; } finally { setOcupado(null); }
  };
  const enviar = async (e?: FormEvent) => {
    e?.preventDefault();
    const m = texto.trim();
    if (!m || ocupado) return;
    onTexto(() => '');   // na hora: ela já pode começar a próxima frase
    if (!await agir('enviar', api.neuraflow.bot.responderConversa(id, m), 'Mensagem enviada.')) onTexto((t) => (t ? `${m}\n${t}` : m));
  };
  // No computador, Enter envia e Shift+Enter pula linha. No celular, Enter pula linha, como em todo aplicativo.
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); void enviar(); }
  };
  const externo = c.canal === 'telegram' || c.canal === 'whatsapp';

  return (
    <>
      {voltar}
      <div className="row-between">
        <div style={{ minWidth: 0 }}>
          <h2 ref={titulo} tabIndex={-1}>{nome(c)}</h2>
          <p className="card-text">{[CANAIS[c.canal], c.nome && contato(c)].filter(Boolean).join(' · ')}</p>
        </div>
        {c.status !== 'bot' && (
          <Button variant="ghost" size="sm" loading={ocupado === 'resolver'} disabled={ocupado !== null}
            onClick={() => agir('resolver', api.neuraflow.bot.resolverConversa(id),
              externo ? 'Resolvida. O bot voltou a responder nesta conversa.' : 'Marcada como resolvida.')}>
            <Check className="icon" />Marcar como resolvida</Button>
        )}
      </div>

      {c.status === 'esperando' && (
        <div className="notice notice-warn"><p>
          <strong>Este cliente está esperando você.</strong>{' '}
          {c.pausado_ate && `O bot parou de responder aqui. Ele volta quando você marcar como resolvida ou depois de ${quando(c.pausado_ate)}.`}
        </p></div>
      )}

      <div ref={mensagens} className="bot-msgs" role="log" aria-label="Mensagens" tabIndex={0}>
        {c.mensagens.map((m, i) => (
          <div key={i} className="bot-balao" data-nosso={m.role !== 'user' || undefined}>
            <span className="bot-balao-quem">{QUEM[m.role]} · {quando(m.criado_em)}</span>
            <p>{m.content}</p>
            {m.transferir && <span className="tag tag-warn">Pediu uma pessoa</span>}
          </div>
        ))}
      </div>

      {c.canal === 'widget' && (
        <div className="notice"><p>{c.impedimento}{' '}
          {c.contato_humano
            ? <>Quem pede uma pessoa recebe este contato: <strong>{c.contato_humano}</strong></>
            : <>Você ainda não informou um contato, então o bot pede o telefone ou o e-mail do visitante.{' '}
                <button type="button" className="link" onClick={onConfigurar}>Informar um contato</button></>}
        </p></div>
      )}
      {externo && c.impedimento && (
        <div className="notice notice-warn"><div>
          <p>{c.impedimento}</p>
          {c.canal === 'whatsapp' && c.contato && (
            <p style={{ marginTop: 8 }}><a className="link" href={`https://wa.me/${c.contato}`} target="_blank" rel="noreferrer">
              Escrever pelo seu próprio WhatsApp <ExternalLink className="icon icon-sm" /></a></p>
          )}
        </div></div>
      )}
      {externo && !c.impedimento && (
        <form className="bot-responder" onSubmit={enviar}>
          <label className="sr-only" htmlFor="bot-resposta">Sua resposta para {nome(c)}</label>
          <textarea id="bot-resposta" className="textarea" rows={2} maxLength={4000} value={texto} aria-describedby="bot-resposta-dica"
            onChange={(e) => { const v = e.target.value; onTexto(() => v); }} onKeyDown={tecla} placeholder="Escreva a sua resposta" />
          <Button type="submit" loading={ocupado === 'enviar'} disabled={ocupado !== null || !texto.trim()}><Send className="icon" />Enviar</Button>
          <span id="bot-resposta-dica" className="field-hint">
            {c.status === 'humano' && c.pausado_ate
              ? `O bot está quieto nesta conversa. Ele volta quando você marcar como resolvida ou depois de ${quando(c.pausado_ate)}.`
              : 'Quando você responde, o bot fica quieto nesta conversa até você marcar como resolvida ou por 12 horas.'}
          </span>
        </form>
      )}
    </>
  );
}
