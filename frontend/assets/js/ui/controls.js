/**
 * NeuraField — controls.js
 * Comportamentos genéricos ligados por atributos data-*:
 *
 *   <button class="switch" role="switch" aria-checked="false">    → liga/desliga
 *   <div data-chip-group="cat"> <button class="chip" data-value="x"> → seleção única
 *   <article data-filter="cat" data-value="x">                     → filtrado pelo grupo "cat"
 *   <button data-toast="Mensagem">                                → feedback visual (até ligar no backend)
 */
(function () {
  document.addEventListener('click', (e) => {
    const sw = e.target.closest('.switch[role="switch"]');
    if (sw) {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      sw.dispatchEvent(new CustomEvent('nf:switch', { bubbles: true, detail: on }));
    }

    const chip = e.target.closest('[data-chip-group] .chip');
    if (chip) {
      const group = chip.closest('[data-chip-group]');
      const attr = chip.hasAttribute('aria-selected') ? 'aria-selected' : 'aria-pressed';
      group.querySelectorAll('.chip').forEach((c) => c.setAttribute(attr, String(c === chip)));
      const name = group.dataset.chipGroup;
      const val = chip.dataset.value;
      document.querySelectorAll(`[data-filter="${name}"]`).forEach((el) => {
        const vals = el.dataset.value.split(' ');
        el.hidden = !(val === 'all' || vals.includes(val));
      });
      group.dispatchEvent(new CustomEvent('nf:chip', { bubbles: true, detail: val }));
    }

    const t = e.target.closest('[data-toast]');
    if (t && NF.toast) NF.toast(t.dataset.toast);
  });
})();
