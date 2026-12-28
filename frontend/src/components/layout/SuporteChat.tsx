/**
 * Chat de suporte da NF: quem responde primeiro é o NeuraBot da própria NF (ou o FAQ, se a IA estiver fora).
 * Se o bot não resolver, "Falar com a equipe" abre um chamado com a conversa, e a equipe responde por e-mail.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Headset, Send, UserRound, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import { config } from '../../lib/config';
import { sessao } from '../../lib/guardado';

type Msg = { de: 'voce' | 'bot' | 'sistema'; texto: string; falhou?: boolean };
const CHAVE = 'nf.suporte';   // começa com "nf.": some junto com os rascunhos quando a pessoa sai
const BOAS_VINDAS: Msg = { de: 'bot', texto: 'Oi! Sou o assistente da NeuraField. Pergunte sobre planos, pagamento, sua conta ou os produtos.' };

export function SuporteChat() {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([BOAS_VINDAS]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [equipe, setEquipe] = useState(false);
  const [pedido, setPedido] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const fim = useRef<HTMLDivElement>(null);
  const conversa = useRef('');
  const conversaId = () => {
    conversa.current = sessao.ler(CHAVE) || conversa.current || crypto.randomUUID();
    sessao.gravar(CHAVE, conversa.current);
    return conversa.current;
  };

  // "Fale com a gente" em qualquer página abre este chat (components/ui/SupportLink.tsx)
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener('nf:ajuda', abrir);
    return () => window.removeEventListener('nf:ajuda', abrir);
  }, []);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [msgs, aberto, equipe]);
  useEffect(() => { if (user?.email) setEmail(user.email); }, [user?.email]);

  // Saiu da conta: num computador compartilhado, a próxima pessoa não pode ler a conversa nem ver o e-mail
  const conta = useRef(user?.id);
  const vez = useRef(0);   // resposta pedida antes de sair não aparece depois
  useEffect(() => {
    if (conta.current && conta.current !== user?.id) {
      vez.current++;
      sessao.apagar(CHAVE); conversa.current = '';
      setMsgs([BOAS_VINDAS]); setTexto(''); setPedido(''); setEquipe(false); setEnviando(false); setEmail(user?.email || '');
    }
    conta.current = user?.id;
  }, [user?.id, user?.email]);

  /** Abre o formulário da equipe já com a última pergunta: ninguém precisa escrever duas vezes. */
  const abrirEquipe = (pergunta: string) => { setPedido((p) => p || pergunta); setEquipe(true); };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    const minha = vez.current;
    setTexto(''); setMsgs((m) => [...m, { de: 'voce', texto: t }]); setEnviando(true);
    try {
      const r = await api.suporte.mensagem({ mensagem: t, conversaId: conversaId(), ...(email ? { email } : {}) });
      if (minha !== vez.current) return;
      setMsgs((m) => [...m, { de: 'bot', texto: r.resposta }]);
      if (r.precisaEmail) {
        setMsgs((m) => [...m, { de: 'sistema', texto: 'Para a equipe responder, deixe seu e-mail abaixo.' }]);
        abrirEquipe(t);
      }
      if (r.transferido) setMsgs((m) => [...m, { de: 'sistema', texto: 'Passei sua conversa para a equipe. Você recebe a resposta por e-mail.' }]);
    } catch {
      if (minha !== vez.current) return;
      setMsgs((m) => [...m, { de: 'sistema', texto: 'Não consegui responder agora. Use "Falar com a equipe" abaixo.', falhou: true }]);
    } finally { if (minha === vez.current) setEnviando(false); }
  };

  const chamarEquipe = async (e: FormEvent) => {
    e.preventDefault();
    const minha = vez.current;
    setEnviando(true);
    try {
      // O pedido vai primeiro e inteiro; o resto do espaço fica para o fim da conversa (sem a saudação do bot)
      const historico = msgs.filter((m) => m.de !== 'sistema' && m !== BOAS_VINDAS)
        .map((m) => `${m.de === 'voce' ? 'Cliente' : 'Bot'}: ${m.texto}`).join('\n');
      const texto = pedido.trim();
      const espaco = 3000 - texto.length - 30;
      const r = await api.suporte.chamado({ conversaId: conversaId(), email,
        mensagem: historico ? `${texto}\n\nConversa com o bot:\n${historico.slice(-espaco)}` : texto });
      if (minha !== vez.current) return;
      setMsgs((m) => [...m, { de: 'voce', texto }, { de: 'sistema', texto: r.mensagem }]);
      setEquipe(false); setPedido('');
    } catch (err) {
      if (minha !== vez.current) return;
      setMsgs((m) => [...m, { de: 'sistema', texto: (err as Error).message, falhou: true }]);
    } finally { if (minha === vez.current) setEnviando(false); }
  };

  return (
    <>
      <AnimatePresence>
        {aberto && (
          <motion.section role="dialog" aria-label="Suporte NeuraField" className="panel"
            initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }}
            style={{ position: 'fixed', right: 20, bottom: 84, zIndex: 95, width: 'min(380px, calc(100vw - 40px))', maxHeight: 'min(560px, calc(100vh - 120px))',
              padding: 0, gap: 0, boxShadow: 'var(--shadow-pop)', background: 'var(--bg-elevated)', overflow: 'hidden' }}>
            <header className="row-between" style={{ flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
              <div><strong>Suporte NeuraField</strong><div className="card-text" style={{ fontSize: 12 }}>Resposta na hora, a equipe entra se precisar</div></div>
              <Button variant="text" size="sm" icon aria-label="Fechar suporte" onClick={() => setAberto(false)}><X className="icon" /></Button>
            </header>
            <div aria-live="polite" style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {msgs.map((m, i) => (
                <div key={i} style={{
                  alignSelf: m.de === 'voce' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '8px 12px', borderRadius: 14, fontSize: 14,
                  whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
                  background: m.de === 'voce' ? 'var(--accent)' : m.de === 'sistema' ? 'transparent' : 'var(--surface-2, rgba(127,127,127,.12))',
                  color: m.de === 'voce' ? 'var(--accent-ink)' : undefined, fontStyle: m.de === 'sistema' ? 'italic' : undefined,
                  border: m.de === 'sistema' ? '1px dashed var(--border)' : undefined,
                }}>{m.texto}{m.falhou && config.SUPPORT_EMAIL && (
                  <>{' '}Se preferir, escreva para <a className="link" href={`mailto:${config.SUPPORT_EMAIL}`}>{config.SUPPORT_EMAIL}</a>.</>
                )}</div>
              ))}
              {enviando && <div className="card-text" style={{ fontSize: 13 }}>digitando…</div>}
              <div ref={fim} />
            </div>
            {equipe ? (
              <form onSubmit={chamarEquipe} style={{ padding: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="card-text" htmlFor="sup-pedido" style={{ fontSize: 13 }}>Como podemos ajudar?</label>
                <textarea id="sup-pedido" className="textarea" rows={3} required minLength={3} maxLength={1500} value={pedido}
                  onChange={(e) => setPedido(e.target.value)} placeholder="Conte o que aconteceu ou o que você quer saber" style={{ minHeight: 72 }} />
                <label className="card-text" htmlFor="sup-email" style={{ fontSize: 13 }}>E-mail para a resposta (a conversa acima vai junto):</label>
                <input id="sup-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" />
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <Button variant="ghost" size="sm" onClick={() => setEquipe(false)}>Voltar</Button>
                  <Button type="submit" size="sm" loading={enviando}>Enviar para a equipe</Button>
                </div>
              </form>
            ) : (
              <form onSubmit={enviar} style={{ padding: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="row" style={{ flexWrap: 'nowrap' }}>
                  <input className="input" maxLength={1500} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva sua dúvida" aria-label="Sua mensagem" />
                  <Button type="submit" icon aria-label="Enviar" disabled={!texto.trim() || enviando}><Send className="icon" /></Button>
                </div>
                <button type="button" className="link" style={{ fontSize: 13, alignSelf: 'flex-start' }} onClick={() => abrirEquipe(texto.trim())}>
                  <UserRound className="icon icon-sm" /> Falar com a equipe
                </button>
              </form>
            )}
          </motion.section>
        )}
      </AnimatePresence>
      <Button className="suporte-fab" data-tour="ajuda" aria-expanded={aberto} aria-label={aberto ? 'Fechar ajuda' : 'Ajuda'} onClick={() => setAberto((a) => !a)}
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 95, borderRadius: 999, boxShadow: 'var(--shadow-pop)' }}>
        {aberto ? <X className="icon" /> : <Headset className="icon" />}<span className="suporte-fab-texto">{aberto ? 'Fechar' : 'Ajuda'}</span>
      </Button>
    </>
  );
}
