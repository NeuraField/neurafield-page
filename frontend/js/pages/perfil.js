/**
 * NeuraField — perfil.js  (Configurações > Minha conta)
 */
(function () {
  const user = NF.session.getUser() || {};
  const $ = (id) => document.getElementById(id);
  $('nome').value = user.nome || '';
  $('email').value = user.email || '';
  $('avatar-preview').textContent = NF.session.initials(user.nome);

  // Prévia da foto de perfil (upload real: TODO backend /usuarios/foto)
  $('foto').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    const av = $('avatar-preview');
    av.textContent = ''; av.style.backgroundImage = `url('${url}')`;
  });
  $('remover-foto').addEventListener('click', () => {
    const av = $('avatar-preview'); av.style.backgroundImage = ''; av.textContent = NF.session.initials(user.nome);
  });

  // Força da senha (mesma regra do auth.js original)
  const colors = ['#f87171', '#f59e0b', '#38bdf8', '#22d3a7'];
  const labels = ['Muito fraca', 'Fraca', 'Boa', 'Forte'];
  $('nova').addEventListener('input', (e) => {
    const v = e.target.value; let s = 0;
    if (v.length >= 8) s++; if (/[A-Z]/.test(v)) s++; if (/[0-9]/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    document.querySelectorAll('.strength-bar i').forEach((b, i) => { b.style.background = i < s ? colors[s - 1] : ''; });
    const t = $('strength-text');
    t.textContent = v ? 'Força da senha: ' + (labels[s - 1] || labels[0]).toLowerCase() : '';
    t.style.color = s ? colors[s - 1] : '';
  });

  $('form-dados').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await NF.api.usuario.atualizar({ nome: $('nome').value, email: $('email').value }); NF.toast('Dados salvos.'); }
    catch { NF.toast('Salvar dados ainda não está disponível no backend.'); }
  });
  $('form-senha').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('nova').value.length < 8) return NF.toast('A nova senha precisa ter pelo menos 8 caracteres.');
    if ($('nova').value !== $('conf').value) return NF.toast('As senhas não são iguais.');
    try { await NF.api.usuario.trocarSenha({ atual: $('atual').value, nova: $('nova').value }); NF.toast('Senha atualizada.'); }
    catch { NF.toast('Troca de senha ainda não está disponível no backend.'); }
  });
})();
