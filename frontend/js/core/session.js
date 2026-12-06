/**
 * NeuraField — session.js
 * Estado de login do usuário (token JWT + dados básicos).
 */
(function () {
  const S = NF.config.STORAGE;

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  NF.session = {
    getToken: () => { try { return localStorage.getItem(S.token); } catch { return null; } },
    getUser() {
      const u = read(S.user);
      if (u) return u;
      if (NF.config.DEMO_MODE) {
        const d = Object.assign({}, NF.config.DEMO_USER);
        if (NF.config.DEMO_HAS_PRODUCT) d.produtos = ['demo'];
        return d;
      }
      return null;
    },
    isLoggedIn() { return !!((this.getToken() || NF.config.DEMO_MODE) && this.getUser()); },

    save(token, user) {
      localStorage.setItem(S.token, token);
      localStorage.setItem(S.user, JSON.stringify(user));
    },

    logout(root = '') {
      localStorage.removeItem(S.token);
      localStorage.removeItem(S.user);
      window.location.href = root + 'pages/login.html';
    },

    /**
     * O NeuraManager é liberado após a compra de um produto.
     * Quando o backend existir, ele deve devolver `usuario.produtos` (array) no login/perfil.
     */
    hasProduct() {
      const u = this.getUser();
      return !!(u && Array.isArray(u.produtos) && u.produtos.length > 0);
    },

    initials(nome) {
      if (!nome) return 'NF';
      const p = nome.trim().split(/\s+/);
      return (p.length === 1 ? p[0][0] : p[0][0] + p[p.length - 1][0]).toUpperCase();
    },
  };
})();
