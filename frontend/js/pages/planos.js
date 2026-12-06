/**
 * NeuraField — planos.js  (Configurações > Planos)
 */
(function () {
  document.addEventListener('nf:chip', (e) => {
    if (!e.target.matches('[data-chip-group="ciclo"]')) return;
    document.querySelectorAll('[data-period]').forEach((p) => { p.textContent = e.detail === 'anual' ? '/ ano' : '/ mês'; });
    // TODO: buscar preços reais com NF.api.planos.listar()
  });
})();
