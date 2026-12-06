/**
 * NeuraField — config.js
 * Configuração global do frontend. Troque API_URL quando o novo backend subir.
 */
window.NF = window.NF || {};

NF.config = {
  // URL do backend (Express). Em desenvolvimento: http://localhost:3000/api
  API_URL: 'https://neuracorpwebpage.onrender.com',

  // Chaves do localStorage (mantidas compatíveis com o site atual)
  STORAGE: {
    token: 'nc_token',
    user:  'nc_user',
    prefs: 'nf_prefs',
  },

  VERSION: '3.0.0',

  // MODO DEMONSTRAÇÃO — mostra a interface "logada" sem precisar do backend.
  // Desligue (false) quando o login real estiver funcionando.
  DEMO_MODE: true,
  DEMO_USER: { nome: 'Nome de Usuário', email: 'usuario@email.com', plano: 'Essencial', produtos: [] },
  // true = simula que o usuário já comprou um produto (libera o NeuraManager)
  DEMO_HAS_PRODUCT: false,
};
