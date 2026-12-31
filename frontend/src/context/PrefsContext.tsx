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
  accent: '#3d41b8',
  font: 'dm',
  readAloud: false,
  reduceMotion: false,
  underlineLinks: false,
  sounds: true,
  menuOrdem: [],
};

/** Tamanho em que o site foi desenhado: a preferência aumenta ou diminui a partir dele. */
export const FONTE_PADRAO = 15;

/**
 * Cores de destaque que a pessoa pode escolher. `claro` é o tom usado no tema claro (contraste com o branco); no
 * escuro vale a própria cor, com `preenche` (botões) e `texto` (links) quando pedem tons diferentes. O anil é a cor
 * de fábrica: os tons dele moram em styles/tokens.css.
 */
export const CORES: { cor: string; nome: string; claro?: string; preenche?: string; texto?: string }[] = [
  { cor: DEFAULT_PREFS.accent, nome: 'Anil NeuraField' },
  { cor: '#8b5cf6', nome: 'Violeta', claro: '#6d28d9', preenche: '#7c3aed', texto: '#b9a2ff' },
  { cor: '#5b8cff', nome: 'Azul', claro: '#2f5fd0' },
  { cor: '#22d3ee', nome: 'Ciano', claro: '#0e7490' },
  { cor: '#34d399', nome: 'Verde', claro: '#047857' },
  { cor: '#f472b6', nome: 'Rosa', claro: '#be185d' },
];
// Paletas antigas: quem tinha uma cor salva passa para a equivalente da paleta atual (cores da logo).
const COR_ANTIGA: Record<string, string> = {
  '#38bdf8': '#22d3ee', '#818cf8': '#8b5cf6', '#22d3a7': '#34d399', '#f59e0b': '#8b5cf6',
  '#7ab8e0': '#8b5cf6', '#9aa5e6': '#5b8cff', '#7cc4a8': '#34d399', '#e0b77a': '#8b5cf6', '#e09bbd': '#f472b6',
};
// Cores claras pedem texto escuro por cima (ex.: no botão principal)
const CORES_CLARAS = new Set(['#22d3ee', '#34d399', '#f472b6', '#5b8cff']);
const atualizarCor = (p: Preferences): Preferences => (COR_ANTIGA[p.accent] ? { ...p, accent: COR_ANTIGA[p.accent] } : p);

function load(): Preferences {
  try { return atualizarCor({ ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(config.STORAGE.prefs) || '{}') }); }
  catch { return { ...DEFAULT_PREFS }; }
}

function apply(p: Preferences) {
  const r = document.documentElement;
  r.style.setProperty('--fs-k', String(p.fontSize / FONTE_PADRAO));
  if (p.theme === 'contrast' || p.accent === DEFAULT_PREFS.accent) { r.style.removeProperty('--accent'); r.style.removeProperty('--accent-text'); }
  else {
    const c = CORES.find((x) => x.cor === p.accent);
    const claro = p.theme === 'light' ? c?.claro ?? p.accent : null;
    r.style.setProperty('--accent', claro ?? c?.preenche ?? p.accent);
    r.style.setProperty('--accent-text', claro ?? c?.texto ?? p.accent);
  }
  if (p.theme === 'dark' && CORES_CLARAS.has(p.accent)) r.style.setProperty('--accent-ink', '#04121f');
  else r.style.removeProperty('--accent-ink');
  r.dataset.theme = p.theme;
  r.dataset.font = p.font;
  r.dataset.motion = p.reduceMotion ? 'reduced' : 'full';
  r.dataset.links = p.underlineLinks ? 'underline' : 'normal';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', { light: '#ffffff', dark: '#10122a', contrast: '#000000' }[p.theme]);
}

interface PrefsValue {
  prefs: Preferences;
  /** Muda uma ou mais preferências (feito pelo usuário → também vai para o backend). */
  setPrefs: (patch: Partial<Preferences>) => void;
  /** Aplica preferências vindas do backend no login (não dispara nova sincronização). */
  hydrate: (patch: Partial<Preferences>) => void;
  /** Volta a aparência ao padrão. A ordem do menu fica: ela tem o próprio "voltar ao padrão", no menu. */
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
  const hydrate = useCallback((patch: Partial<Preferences>) => setState((p) => atualizarCor({ ...p, ...patch })), []);
  const reset = useCallback(() => { setState((p) => ({ ...DEFAULT_PREFS, menuOrdem: p.menuOrdem })); setVersion((v) => v + 1); }, []);

  const value = useMemo(() => ({ prefs, setPrefs, hydrate, reset, version }), [prefs, setPrefs, hydrate, reset, version]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs precisa estar dentro de <PrefsProvider>');
  return v;
}
