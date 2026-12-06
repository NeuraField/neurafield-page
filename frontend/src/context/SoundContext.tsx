/**
 * Sons da interface (arquivos em public/assets/sounds).
 *
 * Usa a Web Audio API: os sons tocam sem atraso e podem se sobrepor.
 * Tocam automaticamente em:
 *   - passar o mouse em botões, links e cartões clicáveis → hover.mp3
 *   - clicar em botões e links                            → click.mp3
 * E pelos componentes, com `useSound().play(...)`:
 *   - formulário enviado com sucesso → submit.mp3
 *   - erro                           → error.mp3
 *   - aviso (toast)                  → notification.mp3
 *
 * Respeita a preferência "Sons da interface". Por regra dos navegadores, nenhum som
 * toca antes da primeira interação (clique ou tecla) do usuário na página.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { asset } from '../lib/config';
import { usePrefs } from './PrefsContext';

export type SoundName = 'hover' | 'click' | 'submit' | 'error' | 'notify';

const SOUNDS: Record<SoundName, { file: string; volume: number; rate: number }> = {
  hover:  { file: 'hover.mp3',        volume: 0.16, rate: 1.0 },
  click:  { file: 'click.mp3',        volume: 0.42, rate: 0.92 },
  submit: { file: 'submit.mp3',       volume: 0.55, rate: 0.95 },
  error:  { file: 'error.mp3',        volume: 0.6,  rate: 0.85 },
  notify: { file: 'notification.mp3', volume: 0.5,  rate: 1.05 },
};

const INTERATIVO = 'a[href], button:not(:disabled), [role="switch"], [role="tab"], summary, .card-link, label.btn';

const Ctx = createContext<{ play: (name: SoundName) => void } | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const { prefs } = usePrefs();
  const enabled = useRef(prefs.sounds);
  enabled.current = prefs.sounds;

  const ctxRef = useRef<AudioContext | null>(null);
  const buffers = useRef<Partial<Record<SoundName, AudioBuffer>>>({});
  const lastHover = useRef<{ el: Element | null; t: number }>({ el: null, t: 0 });

  /** Cria o AudioContext e carrega os sons na primeira interação. */
  const unlock = useCallback(() => {
    if (ctxRef.current) {
      if (ctxRef.current.state === 'suspended') ctxRef.current.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx: AudioContext = new AC();
    ctxRef.current = ctx;
    (Object.keys(SOUNDS) as SoundName[]).forEach(async (name) => {
      try {
        const res = await fetch(asset(`assets/sounds/${SOUNDS[name].file}`));
        buffers.current[name] = await ctx.decodeAudioData(await res.arrayBuffer());
      } catch { /* som opcional: segue sem ele */ }
    });
  }, []);

  const play = useCallback((name: SoundName) => {
    const ctx = ctxRef.current;
    const buf = buffers.current[name];
    if (!enabled.current || !ctx || !buf || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = SOUNDS[name].rate;
    gain.gain.value = SOUNDS[name].volume;
    src.connect(gain).connect(ctx.destination);
    src.start();
  }, []);

  useEffect(() => {
    const onFirst = () => unlock();
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as Element).closest?.(INTERATIVO);
      if (!el || el.closest('[data-sound="off"]')) { lastHover.current.el = null; return; }
      const now = performance.now();
      if (el === lastHover.current.el || now - lastHover.current.t < 70) return;
      lastHover.current = { el, t: now };
      play('hover');
    };
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest?.(INTERATIVO);
      if (!el || el.closest('[data-sound="off"]')) return;
      // Botões de envio tocam o som de "enviado" (ou de erro) quando o formulário responde
      if (el instanceof HTMLButtonElement && el.type === 'submit') return;
      play('click');
    };
    window.addEventListener('pointerdown', onFirst, { capture: true });
    window.addEventListener('keydown', onFirst, { capture: true });
    document.addEventListener('pointerover', onOver);
    document.addEventListener('click', onClick, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', onFirst, { capture: true });
      window.removeEventListener('keydown', onFirst, { capture: true });
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('click', onClick, { capture: true });
    };
  }, [play, unlock]);

  const value = useMemo(() => ({ play }), [play]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSound() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSound precisa estar dentro de <SoundProvider>');
  return v;
}
