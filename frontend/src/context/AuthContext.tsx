/**
 * Sessão do usuário: token JWT + dados da conta.
 * Também sincroniza as preferências de acessibilidade com o backend.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, setToken, setUnauthorizedHandler } from '../lib/api';
import { config } from '../lib/config';
import type { User } from '../lib/types';
import { usePrefs } from './PrefsContext';

const DEMO_USER: User = {
  id: 'demo', nome: 'Usuário Demonstração', email: 'demo@neurafield.com', role: 'user', emailVerificado: true,
  plano: 'gratuito', produtos: [], temAcessoManager: false, preferencias: {}, twoFactorAtivo: false,
};

interface AuthValue {
  user: User | null;
  /** true enquanto confere a sessão salva ao abrir o site */
  loading: boolean;
  isDemo: boolean;
  /** Com o 2FA ligado devolve { etapa }: chame login2fa(etapa, codigo) em seguida. */
  login: (email: string, senha: string) => Promise<User | { etapa: string }>;
  login2fa: (etapa: string, codigo: string) => Promise<User>;
  /** Entra com a passkey do aparelho (digital, rosto, PIN ou chave de segurança). */
  loginPasskey: () => Promise<User>;
  /** Troca o token (ex.: depois de "sair de todos os dispositivos", que gera um token novo para este aparelho). */
  trocarToken: (token: string) => void;
  cadastro: (nome: string, email: string, senha: string) => Promise<User>;
  logout: () => void;
  /** Recarrega a conta no backend (ex.: depois de uma compra) */
  refresh: () => Promise<User | null>;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthValue | null>(null);

function readStored(): { token: string | null; user: User | null } {
  try {
    return {
      token: localStorage.getItem(config.STORAGE.token),
      user: JSON.parse(localStorage.getItem(config.STORAGE.user) || 'null'),
    };
  } catch { return { token: null, user: null }; }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = useRef(readStored());
  const [user, setUserState] = useState<User | null>(stored.current.user ?? (config.DEMO_MODE ? DEMO_USER : null));
  const [loading, setLoading] = useState(Boolean(stored.current.token));
  const { prefs, hydrate, version } = usePrefs();

  setToken(stored.current.token);

  const persist = useCallback((token: string | null, u: User | null) => {
    stored.current = { token, user: u };
    setToken(token);
    try {
      if (token) localStorage.setItem(config.STORAGE.token, token); else localStorage.removeItem(config.STORAGE.token);
      if (u) localStorage.setItem(config.STORAGE.user, JSON.stringify(u)); else localStorage.removeItem(config.STORAGE.user);
    } catch { /* modo privado */ }
    setUserState(u ?? (config.DEMO_MODE ? DEMO_USER : null));
  }, []);

  const logout = useCallback(() => persist(null, null), [persist]);

  const startSession = useCallback((token: string, u: User) => {
    persist(token, u);
    if (u.preferencias && Object.keys(u.preferencias).length) hydrate(u.preferencias);
    return u;
  }, [persist, hydrate]);

  const login = useCallback(async (email: string, senha: string) => {
    const r = await api.auth.login(email, senha);
    if ('precisa2fa' in r) return { etapa: r.etapa };
    return startSession(r.token, r.usuario);
  }, [startSession]);

  const login2fa = useCallback(async (etapa: string, codigo: string) => {
    const r = await api.auth.login2fa(etapa, codigo);
    return startSession(r.token, r.usuario);
  }, [startSession]);

  const loginPasskey = useCallback(async () => {
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const { desafioId, opcoes } = await api.auth.passkeyOpcoes();
    const resposta = await startAuthentication({ optionsJSON: opcoes });
    const r = await api.auth.passkey(desafioId, resposta);
    return startSession(r.token, r.usuario);
  }, [startSession]);

  const trocarToken = useCallback((token: string) => persist(token, stored.current.user), [persist]);

  const cadastro = useCallback(async (nome: string, email: string, senha: string) => {
    const r = await api.auth.cadastro(nome, email, senha);
    return startSession(r.token, r.usuario);
  }, [startSession]);

  const refresh = useCallback(async () => {
    if (!stored.current.token) return null;
    try {
      const { usuario } = await api.usuario.perfil();
      persist(stored.current.token, usuario);
      return usuario;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) { logout(); return null; }
      return stored.current.user;   // backend fora do ar: mantém os dados salvos
    }
  }, [persist, logout]);

  const setUser = useCallback((u: User) => persist(stored.current.token, u), [persist]);

  // Ao abrir o site com uma sessão salva, confere se ela ainda vale
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!stored.current.token) return;
    refresh().finally(() => setLoading(false));
  }, [refresh, logout]);

  // Salva no backend as preferências alteradas pelo usuário (com um pequeno atraso)
  useEffect(() => {
    if (!version || !stored.current.token) return;
    const t = setTimeout(() => { api.usuario.preferencias(prefs).catch(() => {}); }, 800);
    return () => clearTimeout(t);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<AuthValue>(() => ({
    user, loading, isDemo: config.DEMO_MODE && user?.id === 'demo',
    login, login2fa, loginPasskey, trocarToken, cadastro, logout, refresh, setUser,
  }), [user, loading, login, login2fa, loginPasskey, trocarToken, cadastro, logout, refresh, setUser]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return v;
}
