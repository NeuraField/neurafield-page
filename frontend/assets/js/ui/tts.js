/**
 * NeuraField — tts.js
 * Leitura em voz alta (Web Speech API) para pessoas com deficiência visual.
 * Ativado em Configurações > Acessibilidade > "Leitura em voz alta".
 */
(function () {
  const synth = window.speechSynthesis;
  let btn;

  function textOf(el) {
    return (el.innerText || '').replace(/\s+/g, ' ').trim();
  }

  function speak(text) {
    if (!synth || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.rate = 1;
    u.onend = () => setState(false);
    synth.speak(u);
    setState(true);
  }

  function setState(on) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('span').textContent = on ? 'Parar leitura' : 'Ouvir esta página';
  }

  function mount() {
    if (!synth || btn) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.style.cssText = 'position:fixed;left:24px;bottom:24px;z-index:90;box-shadow:var(--shadow-pop)';
    btn.innerHTML = NF.icon('speaker') + '<span>Ouvir esta página</span>';
    btn.addEventListener('click', () => {
      if (synth.speaking) { synth.cancel(); setState(false); return; }
      const sel = String(window.getSelection() || '').trim();
      speak(sel || textOf(document.querySelector('main') || document.body));
    });
    document.body.appendChild(btn);
  }

  function unmount() { if (btn) { synth && synth.cancel(); btn.remove(); btn = null; } }

  function sync(p) { p.readAloud ? mount() : unmount(); }

  document.addEventListener('DOMContentLoaded', () => sync(NF.prefs.get()));
  document.addEventListener('nf:prefs', (e) => sync(e.detail));

  NF.tts = { speak, stop: () => synth && synth.cancel() };
})();
