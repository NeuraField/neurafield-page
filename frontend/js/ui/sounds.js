/**
 * NeuraField — sounds.js
 * Sons curtos da interface (mesmos arquivos do site original).
 * Respeitam a preferência "Sons da interface".
 */
(function () {
  const root = document.body.dataset.root || '';
  const make = (f, rate, vol) => { const a = new Audio(root + 'assets/sounds/' + f); a.playbackRate = rate; a.volume = vol; return a; };
  const S = {
    click:  make('click.mp3', 0.92, 0.5),
    submit: make('submit.mp3', 0.95, 0.6),
    error:  make('error.mp3', 0.85, 0.7),
    notify: make('notification.mp3', 1.05, 0.6),
  };

  function play(name) {
    if (!NF.prefs.get().sounds) return;
    const s = S[name]; if (!s) return;
    s.pause(); s.currentTime = 0; s.play().catch(() => {});
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.btn, .nav-link, .chip, .switch, .menu-item')) play('click');
  });

  NF.sound = play;
})();
