/**
 * NeuraField — api-keys.js  (Configurações > API Keys)
 * Lista de exemplo local. Quando o backend existir: NF.api.apiKeys.listar/criar/revogar.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let keys = [
    { id: 1, nome: '[Integração do site]', fim: 'a91f', prefixo: 'nf_live_', dominio: 'meusite.com', uso: 'Hoje' },
    { id: 2, nome: '[Loja online]', fim: '3c07', prefixo: 'nf_live_', dominio: 'loja.exemplo.com', uso: 'Ontem' },
    { id: 3, nome: '[Ambiente de testes]', fim: '7be2', prefixo: 'nf_test_', dominio: 'localhost', uso: 'Nunca usada' },
  ];

  function render() {
    $('keys-body').innerHTML = keys.length ? keys.map((k) => `<tr>
      <td><strong>${esc(k.nome)}</strong></td>
      <td><code class="code">${k.prefixo}••••••••${k.fim}</code></td>
      <td>${esc(k.dominio)}</td><td class="card-text">${k.uso}</td>
      <td style="text-align:right;white-space:nowrap">
        <button type="button" class="btn btn-ghost btn-sm btn-icon" aria-label="Copiar o final da chave ${esc(k.nome)}" data-copy="${k.fim}">${NF.icon('copy', 'icon-sm')}</button>
        <button type="button" class="btn btn-danger btn-sm" data-revoke="${k.id}">Revogar</button></td></tr>`).join('')
      : `<tr><td colspan="5" class="card-text" style="text-align:center;padding:32px">Nenhuma chave criada ainda.</td></tr>`;
  }

  const form = $('form-chave'), toggle = $('nova-chave');
  const show = (on) => { form.hidden = !on; toggle.setAttribute('aria-expanded', String(on)); if (on) $('kname').focus(); };
  toggle.addEventListener('click', () => show(form.hidden));
  $('cancelar-chave').addEventListener('click', () => show(false));
  $('perms').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (c) c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const fim = Math.random().toString(16).slice(2, 6);
    keys.unshift({ id: Date.now(), nome: $('kname').value, fim, prefixo: 'nf_live_', dominio: $('kdomain').value.replace(/^https?:\/\//, ''), uso: 'Nunca usada' });
    form.reset(); show(false); render();
    NF.toast('Chave criada (simulação). No backend real, a chave completa aparece só agora.');
  });
  $('keys-body').addEventListener('click', (e) => {
    const r = e.target.closest('[data-revoke]');
    if (r && confirm('Revogar esta chave? Integrações que usam ela vão parar de funcionar.')) {
      keys = keys.filter((k) => String(k.id) !== r.dataset.revoke); render(); NF.toast('Chave revogada.');
    }
    const c = e.target.closest('[data-copy]');
    if (c) NF.toast('Por segurança, a chave completa só pode ser copiada no momento da criação.');
  });
  render();
})();
