/** Botão "Ouvir esta página" (Web Speech API, pt-BR). Ativado em Acessibilidade > Leitura em voz alta. */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Square, Volume2 } from 'lucide-react';
import { usePrefs } from '../../context/PrefsContext';

export function ReadAloud() {
  const { prefs } = usePrefs();
  const [speaking, setSpeaking] = useState(false);
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

  useEffect(() => { if (!prefs.readAloud) synth?.cancel(); }, [prefs.readAloud, synth]);
  useEffect(() => () => synth?.cancel(), [synth]);

  if (!synth) return null;

  const toggle = () => {
    if (synth.speaking) { synth.cancel(); setSpeaking(false); return; }
    const sel = String(window.getSelection() || '').trim();
    const text = sel || (document.querySelector('main')?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.speak(u);
    setSpeaking(true);
  };

  return (
    <AnimatePresence>
      {prefs.readAloud && (
        <motion.button type="button" className="btn btn-primary" aria-pressed={speaking} onClick={toggle}
          style={{ position: 'fixed', left: 24, bottom: 24, zIndex: 90, boxShadow: 'var(--shadow-pop)' }}
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
          {speaking ? <Square className="icon" /> : <Volume2 className="icon" />}
          <span>{speaking ? 'Parar leitura' : 'Ouvir esta página'}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
