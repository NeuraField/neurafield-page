/** Configuração global do frontend (lida das variáveis VITE_* — veja frontend/.env.example). */
export const config = {
  API_URL: (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:3000',
  DEMO_MODE: import.meta.env.VITE_DEMO_MODE === 'true',
  // E-mail de suporte (opcional). Sem ele, "Suporte" leva ao formulário de contato do NeuraPartners.
  SUPPORT_EMAIL: (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || '',
  BASE: import.meta.env.BASE_URL,
  VERSION: '4.0.0',
  // Desconto fixo do plano anual (igual ao DESCONTO_ANUAL da API, que calcula o preço anual a partir do mensal)
  DESCONTO_ANUAL: 17,
  // Dias do teste grátis do Core (igual ao TESTE_DIAS da API; 0 esconde o convite)
  TESTE_DIAS: 7,
  STORAGE: { token: 'nf_token', user: 'nf_user', prefs: 'nf_prefs' },
} as const;

/** Caminho de um arquivo da pasta public/ respeitando a pasta base (GitHub Pages usa /neurafield-page/). */
export const asset = (path: string) => `${config.BASE}${path.replace(/^\//, '')}`;
