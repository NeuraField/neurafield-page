/**
 * Sessão do usuário: token JWT + dados da conta.
 * Também sincroniza as preferências de acessibilidade com o backend.
 */
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, setToken, setUnauthorizedHandler } from '../lib/api';
import { config } from '../lib/config';
import { apagarRascunhos, local } from '../lib/guardado';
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

/** Token guardado agora (outra aba pode ter mudado). undefined = armazenamento bloqueado: vale só o da memória. */
function lerToken(): string | null | undefined {
  try { return localStorage.getItem(config.STORAGE.token); } catch { return undefined; }
}

/** Aviso às outras abas de que a pessoa clicou em Sair (sessão vencida também apaga o token, mas mantém os rascunhos). */
const SAIU = 'nf.saiu';
const RENOVAR_MS = 6 * 3_600_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const stored = useRef(readStored());
  const [user, setUserState] = useState<User | null>(stored.current.user ?? (config.DEMO_MODE ? DEMO_USER : null));
  const [loading, setLoading] = useState(Boolean(stored.current.token));
  // Muda quando outra aba entra com outra conta: as telas recomeçam, sem o que era da conta anterior
  const [troca, setTroca] = useState(0);
  const guardou = useRef(Boolean(stored.current.token));   // o token está mesmo no navegador?
  const conferidoEm = useRef(0);
  const { prefs, hydrate, version } = usePrefs();

  setToken(stored.current.token);

  const persist = useCallback((token: string | null, u: User | null) => {
    stored.current = { token, user: u };
    setToken(token);
    try {
      // A conta vai antes do token: é a mudança do token que avisa as outras abas
      if (u) localStorage.setItem(config.STORAGE.user, JSON.stringify(u)); else localStorage.removeItem(config.STORAGE.user);
      if (token) localStorage.setItem(config.STORAGE.token, token); else localStorage.removeItem(config.STORAGE.token);
    } catch { /* modo privado */ }
    guardou.current = Boolean(token) && lerToken() === token;
    setUserState(u ?? (config.DEMO_MODE ? DEMO_USER : null));
  }, []);

  const logout = useCallback(() => {
    apagarRascunhos();
    local.gravar(SAIU, String(Date.now()));
    persist(null, null);
  }, [persist]);

  const startSession = useCallback((token: string, u: User) => {
    conferidoEm.current = Date.now();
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

  const trocarToken = useCallback((token: string) => {
    if (guardou.current && lerToken() === null) persist(null, null);   // saiu em outra aba
    else persist(token, stored.current.user);
  }, [persist]);

  const cadastro = useCallback(async (nome: string, email: string, senha: string) => {
    const r = await api.auth.cadastro(nome, email, senha);
    return startSession(r.token, r.usuario);
  }, [startSession]);

  /** Segue o que outra aba fez com a sessão (saiu, renovou ou entrou com outra conta). true = algo mudou aqui. */
  const seguirOutraAba = useCallback(() => {
    const token = lerToken();
    if (token === undefined || token === stored.current.token) return false;
    if (!token) {
      if (!guardou.current) return false;
      persist(null, null);
      return true;
    }
    const antes = stored.current.user;
    const u = readStored().user ?? antes;
    stored.current = { token, user: u };
    guardou.current = true;
    setToken(token);
    setUserState(u);
    if (antes && u && antes.id !== u.id) setTroca((n) => n + 1);
    recarregar.current();
    return true;
  }, [persist]);

  const refresh = useCallback(async (): Promise<User | null> => {
    const usado = stored.current.token;
    if (!usado) return null;
    try {
      const { usuario, token: novo } = await api.usuario.perfil();
      if (seguirOutraAba()) return stored.current.user;
      const atual = stored.current.token;
      // Enquanto a resposta vinha, a pessoa saiu ou entrou com outra conta: esta resposta não vale mais
      if (!atual || (atual !== usado && stored.current.user?.id !== usuario.id)) return stored.current.user;
      conferidoEm.current = Date.now();
      persist(atual === usado && novo ? novo : atual, usuario);
      return usuario;
    } catch {
      return stored.current.user;   // backend fora do ar: mantém os dados salvos (o 401 já foi tratado em caiu)
    }
  }, [persist, seguirOutraAba]);
  const recarregar = useRef(refresh);
  recarregar.current = refresh;

  /** A API recusou o token. Só derruba a sessão se não houver um mais novo, trocado em outra aba. */
  const caiu = useCallback((usado: string) => {
    if (usado !== stored.current.token) return false;
    const conta = stored.current.user?.id;
    if (lerToken() && seguirOutraAba()) return stored.current.user?.id === conta;
    persist(null, null);
    return false;
  }, [persist, seguirOutraAba]);

  const setUser = useCallback((u: User) => {
    if (!seguirOutraAba()) persist(stored.current.token, u);
  }, [persist, seguirOutraAba]);

  // Ao abrir o site com uma sessão salva, confere se ela ainda vale
  useEffect(() => {
    setUnauthorizedHandler(caiu);
    if (!stored.current.token) return;
    refresh().finally(() => setLoading(false));
  }, [refresh, caiu]);

  // Outra aba saiu ou trocou o token; e quem deixa o site aberto por dias renova a sessão ao voltar para a aba
  useEffect(() => {
    const mudou = (e: StorageEvent) => {
      if (e.key === SAIU) apagarRascunhos();
      if (e.key === null || e.key === config.STORAGE.token) seguirOutraAba();
    };
    const voltou = () => {
      if (document.visibilityState !== 'visible' || seguirOutraAba()) return;
      if (stored.current.token && Date.now() - conferidoEm.current > RENOVAR_MS) refresh();
    };
    window.addEventListener('storage', mudou);
    document.addEventListener('visibilitychange', voltou);
    return () => { window.removeEventListener('storage', mudou); document.removeEventListener('visibilitychange', voltou); };
  }, [refresh, seguirOutraAba]);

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

  return <Ctx.Provider value={value}><Fragment key={troca}>{children}</Fragment></Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return v;
}
