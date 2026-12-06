/**
 * Preferências de acessibilidade e aparência.
 * Ficam salvas neste navegador e, com a conta logada, também no backend
 * (a sincronização é feita pelo AuthContext).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { config } from '../lib/config';
import type { Preferences } from '../lib/types';

export const DEFAULT_PREFS: Preferences = {
  fontSize: 15,
  theme: 'dark',
  accent: '#38bdf8',
  font: 'dm',
  readAloud: false,
  reduceMotion: false,
  underlineLinks: false,
  sounds: true,
};

// No tema claro usamos tons mais escuros da mesma cor, para manter o contraste com o fundo branco
const LIGHT_ACCENT: Record<string, string> = {
  '#38bdf8': '#0369a1', '#818cf8': '#4f46e5', '#22d3a7': '#047857', '#f59e0b': '#b45309', '#f472b6': '#be185d',
};

function load(): Preferences {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(config.STORAGE.prefs) || '{}') }; }
  catch { return { ...DEFAULT_PREFS }; }
}

function apply(p: Preferences) {
  const r = document.documentElement;
  r.style.setProperty('--fs-base', `${p.fontSize}px`);
  if (p.theme === 'contrast') r.style.removeProperty('--accent');
  else r.style.setProperty('--accent', p.theme === 'light' ? LIGHT_ACCENT[p.accent] || p.accent : p.accent);
  r.dataset.theme = p.theme;
  r.dataset.font = p.font;
  r.dataset.motion = p.reduceMotion ? 'reduced' : 'full';
  r.dataset.links = p.underlineLinks ? 'underline' : 'normal';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.theme === 'light' ? '#ffffff' : '#020913');
}

interface PrefsValue {
  prefs: Preferences;
  /** Muda uma ou mais preferências (feito pelo usuário → também vai para o backend). */
  setPrefs: (patch: Partial<Preferences>) => void;
  /** Aplica preferências vindas do backend no login (não dispara nova sincronização). */
  hydrate: (patch: Partial<Preferences>) => void;
  reset: () => void;
  /** Aumenta a cada mudança feita pelo usuário; o AuthContext observa para sincronizar. */
  version: number;
}

const Ctx = createContext<PrefsValue | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setState] = useState<Preferences>(load);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    apply(prefs);
    try { localStorage.setItem(config.STORAGE.prefs, JSON.stringify(prefs)); } catch { /* modo privado */ }
  }, [prefs]);

  const setPrefs = useCallback((patch: Partial<Preferences>) => {
    setState((p) => ({ ...p, ...patch }));
    setVersion((v) => v + 1);
  }, []);
  const hydrate = useCallback((patch: Partial<Preferences>) => setState((p) => ({ ...p, ...patch })), []);
  const reset = useCallback(() => { setState({ ...DEFAULT_PREFS }); setVersion((v) => v + 1); }, []);

  const value = useMemo(() => ({ prefs, setPrefs, hydrate, reset, version }), [prefs, setPrefs, hydrate, reset, version]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs precisa estar dentro de <PrefsProvider>');
  return v;
}
