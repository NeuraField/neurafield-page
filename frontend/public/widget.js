/**
 * Chat do NeuraBot no site do cliente.
 *
 *   <script src="https://neurafield.com.br/widget.js" data-chave="nfw_..." defer></script>
 *
 * Sem dependências e sem build: este arquivo vai para o ar do jeito que está. Regras que não podem quebrar:
 *   - roda no site de OUTRA pessoa: tudo fica num Shadow DOM (o CSS de lá não entra aqui, nem o nosso sai) e
 *     nenhum erro pode derrubar a página dela;
 *   - o que a IA ou o visitante escreve entra como texto (textContent), nunca como HTML;
 *   - a chave é pública. Quem protege a cota do cliente é o servidor (domínios, limite por visitante e por dia).
 */
(() => {
  'use strict';

  const tag = document.currentScript || document.querySelector('script[data-chave][src*="widget.js"]');
  const chave = tag && tag.dataset.chave;
  if (!chave || window.__neurafieldChat) return;
  window.__neurafieldChat = true;

  const API = (tag.dataset.api || 'https://neura-api-p7ji.onrender.com').replace(/\/$/, '');
  const URL_BASE = `${API}/publico/widget/${encodeURIComponent(chave)}`;
  const MAX = 1000;                    // igual ao limite do servidor
  const ESPERA_MS = 75000;             // o servidor pode levar até ~1 min para acordar
  const MAX_GUARDADAS = 40;

  // ─── Memória do navegador (pode estar bloqueada: nunca é obrigatória) ───
  const ler = (onde, k) => { try { return JSON.parse(window[onde].getItem(k)); } catch { return null; } };
  const gravar = (onde, k, v) => { try { window[onde].setItem(k, JSON.stringify(v)); } catch { /* sem espaço ou bloqueado */ } };
  const apagar = (onde, k) => { try { window[onde].removeItem(k); } catch { /* bloqueado */ } };
  const K_CONFIG = `nf-chat-config:${chave}`;
  const K_CONVERSA = `nf-chat:${chave}`;     // sessionStorage: some quando a pessoa fecha a aba

  // ─── Servidor ───
  async function chamar(caminho, corpo) {
    const corta = new AbortController();
    const relogio = setTimeout(() => corta.abort(), ESPERA_MS);
    try {
      const r = await fetch(URL_BASE + caminho, corpo
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: corta.signal }
        : { signal: corta.signal });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(dados.erro || 'Não consegui responder agora.'), { status: r.status });
      return dados;
    } catch (e) {
      if (e.status) throw e;
      throw Object.assign(new Error('Sem conexão com o atendimento. Confira a internet e tente de novo.'), { status: 0 });
    } finally {
      clearTimeout(relogio);
    }
  }

  // ─── Ajudantes de tela ───
  const el = (nome, props = {}, ...filhos) => {
    const n = document.createElement(nome);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    n.append(...filhos);
    return n;
  };
  const icone = (d) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
    return svg;
  };
  const BALAO = 'M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12Z';
  const FECHAR = 'M6 6l12 12M18 6 6 18';
  const ENVIAR = 'M5 12h14M13 6l6 6-6 6';

  /** Texto com links clicáveis e **negrito**, montado com nós de texto (sem innerHTML). */
  function comLinks(texto) {
    const saida = document.createDocumentFragment();
    let resto = 0;
    for (const m of texto.matchAll(/\*\*([^*\n]+)\*\*|https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g)) {
      saida.append(texto.slice(resto, m.index));
      saida.append(m[1] ? el('strong', {}, m[1]) : el('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer nofollow' }, m[0]));
      resto = m.index + m[0].length;
    }
    saida.append(texto.slice(resto));
    return saida;
  }

  /** Preto ou branco: o que der mais contraste sobre a cor escolhida pelo cliente. */
  function corDoTexto(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (luz + 0.05) >= (luz + 0.05) / 0.0555 ? '#ffffff' : '#111114';
  }

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; }
    .nf { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; font: 400 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1c1b22; }
    button, input, textarea { font: inherit; color: inherit; }
    button { cursor: pointer; border: 0; background: none; }
    :focus-visible { outline: 3px solid var(--cor); outline-offset: 2px; }
    textarea:focus-visible { outline: 0; }   /* o foco aparece na barra colorida do formulário */
    svg { width: 24px; height: 24px; display: block; }
    .abrir { display: grid; place-items: center; width: 60px; height: 60px; border-radius: 50%; background: var(--cor); color: var(--sobre); box-shadow: 0 10px 30px rgba(20, 16, 40, .28); transition: transform .18s ease; }
    .abrir:hover { transform: scale(1.05); }
    .abrir svg { width: 28px; height: 28px; }
    .janela { position: absolute; right: 0; bottom: 74px; display: flex; flex-direction: column; width: 372px; height: min(580px, calc(100vh - 114px)); overflow: hidden; border-radius: 18px; background: #fff; box-shadow: 0 24px 70px rgba(20, 16, 40, .3); animation: sobe .2s ease; }
    .janela[hidden] { display: none; }
    @keyframes sobe { from { opacity: 0; transform: translateY(12px); } }
    header { display: flex; align-items: center; gap: 12px; padding: 14px 12px 14px 18px; background: var(--cor); color: var(--sobre); }
    header div { flex: 1; min-width: 0; }
    header strong, header span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    header strong { font-size: 16px; font-weight: 650; }
    header span { font-size: 13px; opacity: .88; }
    header button { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 10px; }
    header button:focus-visible { outline-color: var(--sobre); outline-offset: -4px; }
    .msgs { flex: 1; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 10px; padding: 18px 16px; background: #f6f5f9; }
    .msg { max-width: 84%; padding: 10px 14px; border-radius: 16px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .bot { align-self: flex-start; background: #fff; border-bottom-left-radius: 5px; box-shadow: 0 1px 2px rgba(20, 16, 40, .09); }
    .eu { align-self: flex-end; background: var(--cor); color: var(--sobre); border-bottom-right-radius: 5px; }
    .bot a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
    .erro { align-self: center; max-width: 100%; text-align: center; font-size: 13.5px; color: #9b1c31; background: #fdecef; }
    .erro button { display: block; margin: 6px auto 0; padding: 6px 12px; font-weight: 600; text-decoration: underline; }
    .pontos { display: flex; gap: 5px; padding: 15px 16px; }
    .pontos i { width: 7px; height: 7px; border-radius: 50%; background: #8d8a99; animation: pulsa 1.1s infinite; }
    .pontos i:nth-child(2) { animation-delay: .16s; } .pontos i:nth-child(3) { animation-delay: .32s; }
    @keyframes pulsa { 0%, 70%, 100% { opacity: .3; } 35% { opacity: 1; } }
    form { display: flex; align-items: flex-end; gap: 8px; padding: 12px 12px 8px 16px; border-top: 1px solid #e9e7ef; }
    textarea { flex: 1; min-height: 44px; max-height: 120px; padding: 10px 0; border: 0; outline: 0; resize: none; background: transparent; font-size: 16px; line-height: 1.45; }
    textarea::placeholder { color: #6d6a78; }
    form:focus-within { box-shadow: inset 0 2px 0 var(--cor); }
    form button { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border-radius: 12px; background: var(--cor); color: var(--sobre); }
    form button:disabled { opacity: .4; cursor: default; }
    footer { padding: 0 16px 12px; font-size: 11.5px; line-height: 1.4; color: #65626f; }
    footer a { color: inherit; font-weight: 600; }
    .so-leitor { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (max-width: 480px) {
      .nf { right: 14px; bottom: 14px; }
      .nf.aberto { inset: 0; }
      .aberto .abrir { display: none; }
      .janela { position: static; width: 100%; height: 100%; border-radius: 0; }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
    @media print { .nf { display: none; } }`;

  function montar(cfg) {
    const hospedeiro = el('div', { id: 'neurafield-chat' });
    const raiz = hospedeiro.attachShadow({ mode: 'open' });
    const guardada = ler('sessionStorage', K_CONVERSA) || {};
    let conversa = guardada.conversa || null;
    const mensagens = Array.isArray(guardada.mensagens) ? guardada.mensagens : [];
    let ocupado = false;

    const lista = el('div', { class: 'msgs', role: 'log', 'aria-live': 'polite', 'aria-label': 'Mensagens', tabindex: '0' });
    const campo = el('textarea', { rows: '1', maxlength: String(MAX), placeholder: 'Escreva sua mensagem', 'aria-label': 'Sua mensagem', enterkeyhint: 'send' });
    const enviar = el('button', { type: 'submit', 'aria-label': 'Enviar', disabled: '' }, icone(ENVIAR));
    const form = el('form', {}, campo, enviar);
    const nome = el('strong');
    const quemAtende = el('span');
    const janela = el('div', { class: 'janela', role: 'dialog', hidden: '' },
      el('header', {},
        el('div', {}, nome, quemAtende),
        el('button', { type: 'button', 'aria-label': 'Fechar conversa', onclick: () => abrir(false) }, icone(FECHAR))),
      lista, form,
      el('footer', {}, 'Respostas por IA: podem ter erros. Não envie senhas nem dados de cartão. Feito com ',
        el('a', { href: 'https://neurafield.com.br/?utm_source=chat-no-site', target: '_blank', rel: 'noopener' }, 'NeuraField')));
    const botao = el('button', { class: 'abrir', type: 'button', 'aria-expanded': 'false', onclick: () => abrir(janela.hidden) }, icone(BALAO));
    const caixa = el('div', { class: 'nf' }, janela, botao);
    // Folha criada por código passa em sites que proíbem <style> (CSP); navegador antigo usa o <style>
    try {
      const folha = new CSSStyleSheet();
      folha.replaceSync(CSS);
      raiz.adoptedStyleSheets = [folha];
    } catch { raiz.append(el('style', {}, CSS)); }
    raiz.append(caixa);
    // Fora do <body>: um transform ou filter nele tiraria o botão do canto da tela
    document.documentElement.append(hospedeiro);

    const rolar = () => { lista.scrollTop = lista.scrollHeight; };
    const desenhar = (de, texto) => {
      const quem = el('span', { class: 'so-leitor' }, de === 'eu' ? 'Você: ' : `${cfg.atendente}: `);
      lista.append(el('div', { class: `msg ${de}` }, quem, comLinks(texto)));
      rolar();
    };
    const saudacao = el('div', { class: 'msg bot' });
    /** Cor, nomes e saudação na tela. Também serve para trocar a aparência com a conversa aberta. */
    const vestir = (nova) => {
      cfg = nova;
      caixa.style.setProperty('--cor', cfg.cor);
      caixa.style.setProperty('--sobre', corDoTexto(cfg.cor));
      nome.textContent = cfg.negocio;
      quemAtende.textContent = `${cfg.atendente}, atendente virtual`;
      janela.setAttribute('aria-label', `Conversa com ${cfg.negocio}`);
      botao.setAttribute('aria-label', `Abrir conversa com ${cfg.negocio}`);
      saudacao.replaceChildren(el('span', { class: 'so-leitor' }), comLinks(cfg.saudacao));
      lista.querySelectorAll('.bot:not(.pontos) > .so-leitor').forEach((n) => { n.textContent = `${cfg.atendente}: `; });
    };
    const guardar = (de, texto) => {
      mensagens.push([de, texto]);
      gravar('sessionStorage', K_CONVERSA, { conversa, mensagens: mensagens.slice(-MAX_GUARDADAS) });
    };

    function abrir(sim) {
      janela.hidden = !sim;
      caixa.classList.toggle('aberto', sim);
      botao.setAttribute('aria-expanded', String(sim));
      botao.replaceChildren(icone(sim ? FECHAR : BALAO));
      if (sim) { rolar(); campo.focus(); } else botao.focus();
    }

    const ajustar = () => {
      campo.style.height = 'auto';
      campo.style.height = `${campo.scrollHeight}px`;
      enviar.disabled = ocupado || !campo.value.trim();
    };

    async function mandar(texto) {
      ocupado = true;
      ajustar();
      const digitando = el('div', { class: 'msg bot pontos', role: 'status' }, el('span', { class: 'so-leitor' }, 'Digitando'), el('i'), el('i'), el('i'));
      lista.append(digitando);
      rolar();
      try {
        const r = await chamar('/mensagem', { mensagem: texto, conversa });
        conversa = r.conversa || conversa;
        const contato = r.contato && !r.resposta.includes(r.contato) ? `\n\nContato: ${r.contato}` : '';
        digitando.remove();
        desenhar('bot', r.resposta + contato);
        guardar('bot', r.resposta + contato);
      } catch (e) {
        digitando.remove();
        const aviso = el('div', { class: 'msg erro', role: 'alert' }, e.message);
        // 4xx (fora 429) não melhora tentando de novo
        if (!e.status || e.status === 429 || e.status >= 500) {
          aviso.append(el('button', { type: 'button', onclick: () => { if (!ocupado) { aviso.remove(); mandar(texto); } } }, 'Tentar de novo'));
        }
        lista.append(aviso);
        rolar();
      } finally {
        ocupado = false;
        ajustar();
      }
    }

    campo.addEventListener('input', ajustar);
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto || ocupado) return;
      campo.value = '';
      desenhar('eu', texto);
      guardar('eu', texto);
      mandar(texto);
    });
    // Muitos sites têm atalhos de teclado: o que é digitado aqui não vaza para a página.
    for (const t of ['keydown', 'keyup', 'keypress']) {
      hospedeiro.addEventListener(t, (e) => { if (t === 'keydown' && e.key === 'Escape' && !janela.hidden) abrir(false); e.stopPropagation(); });
    }

    lista.append(saudacao);
    vestir(cfg);
    mensagens.forEach(([de, texto]) => desenhar(de === 'eu' ? 'eu' : 'bot', String(texto)));
    return { vestir, tirar: () => hospedeiro.remove() };
  }

  async function iniciar() {
    // Abre na hora com a aparência guardada e confere a atual em segundo plano
    const guardada = (ler('localStorage', K_CONFIG) || {}).cfg;
    let chat = guardada ? montar(guardada) : null;
    try {
      const cfg = await chamar('');
      gravar('localStorage', K_CONFIG, { cfg });
      if (!chat) chat = montar(cfg);
      else if (JSON.stringify(cfg) !== JSON.stringify(guardada)) chat.vestir(cfg);
    } catch (e) {
      // 404 e 403: o dono desligou o chat, trocou o código ou tirou este site da lista
      if (e.status === 404 || e.status === 403) { apagar('localStorage', K_CONFIG); if (chat) chat.tirar(); }
      // Fica quieto para o visitante; o dono do site vê o motivo no console (F12).
      console.warn(`[NeuraField] O chat não abriu neste site (${location.hostname}): ${e.message}`);
    }
  }

  const comecar = () => iniciar().catch((e) => console.warn('[NeuraField]', e));
  if (document.body) comecar();
  else document.addEventListener('DOMContentLoaded', comecar);
})();
