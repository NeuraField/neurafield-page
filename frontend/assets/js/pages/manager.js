/**
 * NeuraField — manager.js
 * Mostra o painel do NeuraManager só para quem já comprou um produto.
 */
(function () {
  const ok = NF.session.hasProduct();
  document.getElementById('manager-locked').hidden = ok;
  document.getElementById('manager-panel').hidden = !ok;
  // TODO: quando o backend existir, carregar produtos/estatísticas com NF.api.get('/manager/resumo')
})();
