/**
 * NeuraField — seguranca.js  (Configurações > Privacidade e segurança)
 * 2FA e passkeys são simulados no front. Fluxos reais: TODO backend
 *   - 2FA: POST /seguranca/2fa/iniciar → QR code (TOTP) → POST /seguranca/2fa/confirmar
 *   - Passkeys: WebAuthn (navigator.credentials.create) + /seguranca/passkeys
 */
(function () {
  const state = { twofa: false, passkey: false };
  function render() {
    document.querySelectorAll('[data-auth]').forEach((row) => {
      const on = state[row.dataset.auth];
      const st = row.querySelector('[data-status]'); const btn = row.querySelector('[data-action]');
      st.textContent = on ? 'Ativada' : 'Desativada';
      st.className = 'tag ' + (on ? 'tag-green' : 'tag-warn');
      btn.textContent = on ? 'Gerenciar' : 'Ativar';
      btn.className = 'btn ' + (on ? 'btn-ghost' : 'btn-primary');
    });
    const score = 2 + state.twofa + state.passkey;
    document.getElementById('score').textContent = score + '/4';
    document.getElementById('score-ring').style.setProperty('--deg', score * 90 + 'deg');
    document.getElementById('score-label').textContent = ['Baixo', 'Baixo', 'Médio', 'Bom', 'Excelente'][score];
  }
  document.querySelectorAll('[data-auth] [data-action]').forEach((btn) => btn.addEventListener('click', () => {
    const k = btn.closest('[data-auth]').dataset.auth; state[k] = !state[k]; render();
  }));
  render();
})();
