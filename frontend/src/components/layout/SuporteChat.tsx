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

type Msg = { de: 'voce' | 'bot' | 'sistema'; texto: string };
const CHAVE = 'nf-suporte-conversa';
const BOAS_VINDAS: Msg = { de: 'bot', texto: 'Oi! Sou o assistente da NeuraField. Pergunte sobre planos, pagamento, sua conta ou os produtos.' };

function conversaId() {
  let id = sessionStorage.getItem(CHAVE);
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(CHAVE, id); }
  return id;
}

export function SuporteChat() {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([BOAS_VINDAS]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [equipe, setEquipe] = useState(false);
  const [email, setEmail] = useState(user?.email || '');
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }); }, [msgs, aberto, equipe]);
  useEffect(() => { if (user?.email) setEmail(user.email); }, [user?.email]);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto(''); setMsgs((m) => [...m, { de: 'voce', texto: t }]); setEnviando(true);
    try {
      const r = await api.suporte.mensagem({ mensagem: t, conversaId: conversaId(), ...(email ? { email } : {}) });
      setMsgs((m) => [...m, { de: 'bot', texto: r.resposta }]);
      if (r.transferido) setMsgs((m) => [...m, { de: 'sistema', texto: 'Passei sua conversa para a equipe. Você recebe a resposta por e-mail.' }]);
    } catch {
      setMsgs((m) => [...m, { de: 'sistema', texto: 'Não consegui responder agora. Use "Falar com a equipe" abaixo.' }]);
    } finally { setEnviando(false); }
  };

  const chamarEquipe = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const historico = msgs.filter((m) => m.de !== 'sistema').map((m) => `${m.de === 'voce' ? 'Cliente' : 'Bot'}: ${m.texto}`).join('\n');
      const r = await api.suporte.chamado({ conversaId: conversaId(), email, mensagem: historico.slice(-3000) || 'Quero falar com a equipe.' });
      setMsgs((m) => [...m, { de: 'sistema', texto: r.mensagem }]); setEquipe(false);
    } catch (err) {
      setMsgs((m) => [...m, { de: 'sistema', texto: (err as Error).message }]);
    } finally { setEnviando(false); }
  };

  return (
    <>
      <AnimatePresence>
        {aberto && (
          <motion.section role="dialog" aria-label="Suporte NeuraField" className="panel"
            initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }}
            style={{ position: 'fixed', right: 20, bottom: 84, zIndex: 95, width: 'min(380px, calc(100vw - 40px))', maxHeight: 'min(560px, calc(100vh - 120px))',
              padding: 0, gap: 0, boxShadow: 'var(--shadow-pop)', background: 'var(--bg-elevated)', overflow: 'hidden' }}>
            <header className="row-between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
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
                }}>{m.texto}</div>
              ))}
              {enviando && <div className="card-text" style={{ fontSize: 13 }}>digitando…</div>}
              <div ref={fim} />
            </div>
            {equipe ? (
              <form onSubmit={chamarEquipe} style={{ padding: 12, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="card-text" htmlFor="sup-email" style={{ fontSize: 13 }}>A equipe responde neste e-mail, com a conversa acima:</label>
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
                <button type="button" className="link" style={{ fontSize: 13, alignSelf: 'flex-start' }} onClick={() => setEquipe(true)}>
                  <UserRound className="icon icon-sm" /> Falar com a equipe
                </button>
              </form>
            )}
          </motion.section>
        )}
      </AnimatePresence>
      <Button className="suporte-fab" data-tour="ajuda" aria-expanded={aberto} aria-label={aberto ? 'Fechar suporte' : 'Abrir suporte'} onClick={() => setAberto((a) => !a)}
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 95, borderRadius: 999, boxShadow: 'var(--shadow-pop)' }}>
        {aberto ? <X className="icon" /> : <Headset className="icon" />}<span className="hide-sm">{aberto ? 'Fechar' : 'Ajuda'}</span>
      </Button>
    </>
  );
}
