/**
 * NeuraField — plugins.js  (Configurações > Plugins e extensões)
 */
(function () {
  document.addEventListener('nf:switch', (e) => {
    const card = e.target.closest('[data-filter="plug"]'); if (!card) return;
    card.dataset.value = e.detail ? 'on' : 'off';
    const st = card.querySelector('[data-status]');
    st.textContent = e.detail ? 'Ativo' : 'Disponível';
    st.className = 'tag ' + (e.detail ? 'tag-green' : 'tag-muted');
    // TODO backend: NF.api.put('/plugins/' + id, { ativo: e.detail })
  });

  // Busca por nome
  document.getElementById('bp').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('[data-filter="plug"]').forEach((c) => {
      c.style.display = c.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
})();
