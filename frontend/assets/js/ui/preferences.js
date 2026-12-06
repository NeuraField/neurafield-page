/**
 * NeuraField — preferences.js
 * Preferências de acessibilidade e aparência.
 * Carregado no <head> para aplicar tema/fonte ANTES de a página aparecer (sem "piscar").
 * Quando o backend existir, sincronize com NF.api.usuario.preferencias().
 */
(function () {
  window.NF = window.NF || {};
  const KEY = 'nf_prefs';

  const DEFAULTS = {
    fontSize: 15,          // 14 | 15 | 18 | 21
    theme: 'dark',         // dark | light | contrast
    accent: '#38bdf8',
    font: 'dm',            // dm | atkinson | lexend
    readAloud: false,
    reduceMotion: false,
    underlineLinks: false,
    sounds: true,
  };

  function load() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch { return Object.assign({}, DEFAULTS); }
  }

  function apply(p) {
    const r = document.documentElement;
    r.style.setProperty('--fs-base', p.fontSize + 'px');
    // No tema claro, usamos tons mais escuros da mesma cor para manter o contraste com o fundo branco
    const LIGHT = { '#38bdf8': '#0369a1', '#818cf8': '#4f46e5', '#22d3a7': '#047857', '#f59e0b': '#b45309', '#f472b6': '#be185d' };
    if (p.theme === 'light') r.style.setProperty('--accent', LIGHT[p.accent] || p.accent);
    else if (p.theme !== 'contrast') r.style.setProperty('--accent', p.accent);
    else r.style.removeProperty('--accent');
    r.dataset.accent = p.accent;
    r.dataset.theme = p.theme;
    r.dataset.font = p.font;
    r.dataset.motion = p.reduceMotion ? 'reduced' : 'full';
    r.dataset.links = p.underlineLinks ? 'underline' : 'normal';
  }

  NF.prefs = {
    DEFAULTS,
    get: load,
    set(patch) {
      const next = Object.assign(load(), patch);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* modo privado */ }
      apply(next);
      document.dispatchEvent(new CustomEvent('nf:prefs', { detail: next }));
      return next;
    },
    reset() { try { localStorage.removeItem(KEY); } catch {} apply(DEFAULTS);
      document.dispatchEvent(new CustomEvent('nf:prefs', { detail: DEFAULTS })); return DEFAULTS; },
    apply,
  };

  apply(load());
})();
