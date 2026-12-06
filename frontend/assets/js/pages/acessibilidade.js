/**
 * NeuraField — acessibilidade.js  (Configurações > Acessibilidade e aparência)
 * Liga os controles da página ao módulo NF.prefs (ui/preferences.js).
 */
(function () {
  function sync(p) {
    document.querySelectorAll('[data-pref-group]').forEach((g) => {
      const key = g.dataset.prefGroup;
      g.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(String(p[key]) === b.dataset.v)));
    });
    document.querySelectorAll('.switch[data-pref]').forEach((s) => s.setAttribute('aria-checked', String(!!p[s.dataset.pref])));
  }

  document.querySelectorAll('[data-pref-group]').forEach((g) => {
    g.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const key = g.dataset.prefGroup;
      NF.prefs.set({ [key]: key === 'fontSize' ? Number(b.dataset.v) : b.dataset.v });
    });
  });
  document.addEventListener('nf:switch', (e) => {
    const k = e.target.dataset.pref; if (k) NF.prefs.set({ [k]: e.detail });
  });
  document.getElementById('reset-prefs').addEventListener('click', () => { NF.prefs.reset(); NF.toast('Preferências restauradas.'); });
  document.addEventListener('nf:prefs', (e) => sync(e.detail));
  sync(NF.prefs.get());
})();
