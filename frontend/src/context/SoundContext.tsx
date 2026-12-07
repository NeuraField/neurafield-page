/**
 * Sons da interface (arquivos em public/assets/sounds).
 *
 * Regra: som só onde ele informa algo, para não cansar.
 *   - Clique (click.mp3) toca SÓ em ações importantes: botões principais (.btn-primary),
 *     interruptores e qualquer elemento com data-sound="click". Navegar por menus e links é silencioso.
 *   - Pelos componentes, com `useSound().play(...)`:
 *       formulário enviado com sucesso → submit.mp3
 *       erro                           → error.mp3
 *       aviso (toast)                  → notification.mp3
 *   - Não há som ao passar o mouse.
 *   - Dois sons quase juntos (ex.: "enviado" + o aviso que aparece logo depois) viram um só.
 * Use data-sound="off" num elemento para silenciá-lo de vez.
 *
 * Respeita a preferência "Sons da interface". Por regra dos navegadores, nenhum som
 * toca antes da primeira interação (clique ou tecla) do usuário na página.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { asset } from '../lib/config';
import { usePrefs } from './PrefsContext';

export type SoundName = 'click' | 'submit' | 'error' | 'notify';

const SOUNDS: Record<SoundName, { file: string; volume: number; rate: number }> = {
  click:  { file: 'click.mp3',        volume: 0.32, rate: 0.92 },
  submit: { file: 'submit.mp3',       volume: 0.55, rate: 0.95 },
  error:  { file: 'error.mp3',        volume: 0.6,  rate: 0.85 },
  notify: { file: 'notification.mp3', volume: 0.5,  rate: 1.05 },
};

/** Só estes elementos fazem "clique" sonoro. */
const COM_SOM = '.btn-primary:not(:disabled), [role="switch"], [data-sound="click"]';
/** Intervalo mínimo entre dois sons quaisquer (ms). */
const INTERVALO = 350;

const Ctx = createContext<{ play: (name: SoundName) => void } | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const { prefs } = usePrefs();
  const enabled = useRef(prefs.sounds);
  enabled.current = prefs.sounds;

  const ctxRef = useRef<AudioContext | null>(null);
  const buffers = useRef<Partial<Record<SoundName, AudioBuffer>>>({});
  const ultimoSom = useRef(0);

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
    const agora = performance.now();
    if (agora - ultimoSom.current < INTERVALO) return;
    ultimoSom.current = agora;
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
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest?.(COM_SOM);
      if (!el || el.closest('[data-sound="off"]')) return;
      // Botões de envio tocam o som de "enviado" (ou de erro) quando o formulário responde
      if (el instanceof HTMLButtonElement && el.type === 'submit') return;
      play('click');
    };
    window.addEventListener('pointerdown', onFirst, { capture: true });
    window.addEventListener('keydown', onFirst, { capture: true });
    document.addEventListener('click', onClick, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', onFirst, { capture: true });
      window.removeEventListener('keydown', onFirst, { capture: true });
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
