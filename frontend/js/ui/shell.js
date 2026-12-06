/**
 * NeuraField — shell.js
 * Monta a "casca" comum de todas as páginas: barra lateral, barra superior,
 * dropdown da conta e rodapé. Cada página só declara no <body>:
 *
 *   data-root="../"         caminho até a pasta frontend/ ("" no index, "../" em pages/, "../../" em pages/conta/)
 *   data-section="platform" | "settings"
 *   data-page="hub"         chave da aba ativa
 *   data-crumb="NeuraHub"   nome exibido no breadcrumb
 */
(function () {
  const body = document.body;
  const R = body.dataset.root || '';
  const SECTION = body.dataset.section || 'platform';
  const PAGE = body.dataset.page || '';
  const CRUMB = body.dataset.crumb || '';

  // ─── Rotas ────────────────────────────────────────────────
  const PLATFORM = [
    { key: 'hub',      label: 'NeuraHub',           href: 'index.html',              icon: 'hub' },
    { key: 'place',    label: 'NeuraPlace',         href: 'pages/neuraplace.html',        icon: 'place' },
    { key: 'partners', label: 'NeuraPartners',      href: 'pages/neurapartners.html',     icon: 'partners' },
    { key: 'collab',   label: 'NeuraCollaborators', href: 'pages/neuracollaborators.html', icon: 'collab' },
    { key: 'manager',  label: 'NeuraManager',       href: 'pages/neuramanager.html',      icon: 'manager', requiresProduct: true },
  ];
  const SETTINGS = [
    { key: 'perfil',        label: 'Minha conta',                href: 'pages/conta/perfil.html',        icon: 'user',   sub: 'Perfil, foto e senha' },
    { key: 'acessibilidade',label: 'Acessibilidade e aparência', href: 'pages/conta/acessibilidade.html', icon: 'access', sub: 'Fonte, cores e leitura em voz alta' },
    { key: 'seguranca',     label: 'Privacidade e segurança',    href: 'pages/conta/seguranca.html',     icon: 'shield', sub: '2FA, chaves de acesso e dados' },
    { key: 'api-keys',      label: 'API Keys',                   href: 'pages/conta/api-keys.html',      icon: 'key',    sub: 'Integração com sites permitidos' },
    { key: 'plugins',       label: 'Plugins e extensões',        href: 'pages/conta/plugins.html',       icon: 'plug',   sub: 'Recursos adicionais do site' },
    { key: 'planos',        label: 'Planos',                     href: 'pages/conta/planos.html',        icon: 'card',   sub: 'Planos e pacotes' },
  ];
  NF.routes = { PLATFORM, SETTINGS };

  const I = NF.icon;
  const user = NF.session.getUser();
  const logged = NF.session.isLoggedIn();
  const hasProduct = NF.session.hasProduct();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ─── Barra lateral ────────────────────────────────────────
  function brand() {
    return `<a class="brand" href="${R}index.html" aria-label="NeuraField, ir para o início">
      <img src="${R}assets/imgs/nflogo.png" alt="">
      <span><span class="brand-name">Neura<span>Field</span></span><span class="brand-tag">Inovação &amp; Tecnologia</span></span>
    </a>`;
  }

  function navLink(item) {
    const current = item.key === PAGE ? ' aria-current="page"' : '';
    const locked = item.requiresProduct && !hasProduct;
    return `<a class="nav-link${locked ? ' is-locked' : ''}" href="${R}${item.href}"${current}>
      ${I(item.icon)}<span>${item.label}</span>
      ${locked ? `<span class="lock" title="Liberado após a compra de um produto">${I('lock', 'icon-sm')}<span class="sr-only">(bloqueado)</span></span>` : ''}
    </a>`;
  }

  function sidebar() {
    if (SECTION === 'settings') {
      return `${brand()}
        <nav class="nav" aria-label="Configurações">
          <a class="nav-back" href="${R}index.html">${I('back', 'icon-sm')}Voltar para a plataforma</a>
          <div class="nav-label">Configurações</div>
          ${SETTINGS.map(navLink).join('')}
        </nav>`;
    }
    return `${brand()}
      <nav class="nav" aria-label="Módulos da plataforma">
        <div class="nav-label">Plataforma</div>
        ${PLATFORM.map(navLink).join('')}
      </nav>
      <div class="sidebar-foot">
        ${logged ? `<div class="plan-box"><small>Plano atual</small><strong>${esc(user.plano || 'Gratuito')}</strong>
          <a class="btn btn-ghost btn-sm btn-block" href="${R}pages/conta/planos.html" style="color:var(--accent)">Gerenciar plano</a></div>` : ''}
        <div class="status"><span class="status-dot"></span>Sistemas operacionais</div>
      </div>`;
  }

  // ─── Barra superior + dropdown da conta ───────────────────
  function accountArea() {
    if (!logged) {
      return `<a class="btn btn-ghost" href="${R}pages/login.html">Entrar</a>
              <a class="btn btn-primary" href="${R}pages/cadastro.html">Criar conta</a>`;
    }
    const ini = NF.session.initials(user.nome);
    const avatar = (cls = '') => user.foto
      ? `<span class="avatar ${cls}" style="background-image:url('${esc(user.foto)}')"></span>`
      : `<span class="avatar ${cls}">${esc(ini)}</span>`;
    return `<div class="account">
      <button type="button" class="account-btn" id="nf-account-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="nf-account-menu">
        ${avatar()}<span class="btn-label">${esc(user.nome.split(' ')[0])}</span>${I('chev', 'icon-sm')}
      </button>
      <div class="account-menu" id="nf-account-menu" role="menu" hidden>
        <div class="account-head">${avatar('avatar-lg')}<div><strong>${esc(user.nome)}</strong><small>${esc(user.email)}</small></div></div>
        <div class="menu-divider"></div>
        ${SETTINGS.map((s) => `<a class="menu-item" role="menuitem" href="${R}${s.href}">
            <span class="mi-icon">${I(s.icon)}</span><span><strong>${s.label}</strong><small>${s.sub}</small></span></a>`).join('')}
        <div class="menu-divider"></div>
        <button type="button" class="menu-item danger" role="menuitem" id="nf-logout">
          <span class="mi-icon" style="color:inherit">${I('out')}</span>Sair</button>
      </div>
    </div>`;
  }

  function topbar() {
    const root = SECTION === 'settings' ? 'Configurações' : 'NeuraField';
    return `<button type="button" class="btn btn-ghost btn-icon menu-toggle" id="nf-menu-toggle" aria-label="Abrir menu" aria-expanded="false">${I('menu')}</button>
      <nav class="crumbs" aria-label="Você está em"><span>${root}</span><span aria-hidden="true">/</span><span aria-current="page">${esc(CRUMB)}</span></nav>
      ${SECTION === 'platform' ? `<form class="search" role="search" onsubmit="return false">
        <label class="sr-only" for="nf-search">Pesquisar na plataforma</label>
        ${I('search')}<input id="nf-search" class="input" type="search" placeholder="Pesquisar produtos, parceiros, configurações...">
      </form>` : ''}
      <div class="topbar-actions">
        ${SECTION === 'platform' ? `<a class="btn btn-ghost" href="${R}pages/conta/planos.html" style="color:var(--accent)">Planos</a>
          <button type="button" class="btn btn-ghost btn-icon" aria-label="Notificações">${I('bell')}</button>` : ''}
        ${accountArea()}
      </div>`;
  }

  function footer() {
    return `<span>© NeuraField · Inovação &amp; Tecnologia</span>
      <nav aria-label="Rodapé"><a href="${R}pages/conta/seguranca.html">Privacidade</a><a href="#">Termos de uso</a><a href="#">Suporte</a></nav>`;
  }

  // ─── Comportamento ────────────────────────────────────────
  function bindAccountMenu() {
    const btn = document.getElementById('nf-account-btn');
    const menu = document.getElementById('nf-account-menu');
    if (!btn) return;
    const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
    const open = (focusFirst) => { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); if (focusFirst) items()[0].focus(); };
    const close = (focusBtn) => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus(); };

    btn.addEventListener('click', () => (menu.hidden ? open(false) : close(false)));
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); open(true); } });
    menu.addEventListener('keydown', (e) => {
      const list = items(); const i = list.indexOf(document.activeElement);
      if (e.key === 'Escape') close(true);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.account')) close(false); });
    document.getElementById('nf-logout').addEventListener('click', () => NF.session.logout(R));
  }

  function bindMobileMenu() {
    const t = document.getElementById('nf-menu-toggle');
    const sb = document.getElementById('nf-sidebar');
    let scrim;
    const set = (on) => {
      sb.classList.toggle('is-open', on); t.setAttribute('aria-expanded', String(on));
      if (on) { scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.onclick = () => set(false); document.body.appendChild(scrim); }
      else if (scrim) { scrim.remove(); scrim = null; }
    };
    t.addEventListener('click', () => set(!sb.classList.contains('is-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }

  // ─── Montagem ─────────────────────────────────────────────
  const sb = document.getElementById('nf-sidebar');
  const tb = document.getElementById('nf-topbar');
  const ft = document.getElementById('nf-footer');
  if (sb) sb.innerHTML = sidebar();
  if (tb) tb.innerHTML = topbar();
  if (ft) ft.innerHTML = footer();
  NF.hydrateIcons();
  bindAccountMenu();
  if (tb) bindMobileMenu();

  // Utilitário de aviso rápido
  NF.toast = function (msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); NF.sound && NF.sound('notify');
    setTimeout(() => t.remove(), 3200);
  };
})();
