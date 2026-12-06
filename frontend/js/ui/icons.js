/**
 * NeuraField — icons.js
 * Ícones em SVG de traço (sem emojis). Uso: NF.icon('hub') ou NF.icon('hub', 'icon-lg')
 */
(function () {
  const P = {
    hub:      'M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z',
    place:    'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z M3 6h18 M16 10a4 4 0 0 1-8 0',
    partners: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
    collab:   'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
    manager:  'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
    user:     'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    access:   'M12 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M4 8.5l8 1.5 8-1.5 M12 10v4.5 M8.5 21l3.5-6.5 3.5 6.5',
    key:      'M7.5 15.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M11.5 11h10 M18 11v4 M21 11v3',
    plug:     'M10 4a2 2 0 1 1 4 0v1h4a1 1 0 0 1 1 1v4h-1a2 2 0 1 0 0 4h1v4a1 1 0 0 1-1 1h-4v-1a2 2 0 1 0-4 0v1H6a1 1 0 0 1-1-1v-4h1a2 2 0 1 0 0-4H5V6a1 1 0 0 1 1-1h4V4z',
    shield:   'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    card:     'M2 6h20v12H2z M2 10h20',
    out:      'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
    search:   'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3',
    bell:     'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.7 21a2 2 0 0 1-3.4 0',
    chev:     'M6 9l6 6 6-6',
    back:     'M15 18l-6-6 6-6',
    next:     'M9 6l6 6-6 6',
    arrow:    'M5 12h14 M13 6l6 6-6 6',
    lock:     'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
    menu:     'M3 6h18 M3 12h18 M3 18h18',
    close:    'M18 6 6 18 M6 6l12 12',
    check:    'M20 6 9 17l-5-5',
    plus:     'M12 5v14 M5 12h14',
    copy:     'M9 9h12v12H9z M5 15H3V3h12v2',
    warn:     'M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    speaker:  'M11 5 6 9H2v6h4l5 4z M15.5 8.5a5 5 0 0 1 0 7 M19 5a10 10 0 0 1 0 14',
    mail:     'M3 5h18v14H3z M3 7l9 6 9-6',
    code:     'M16 18l6-6-6-6 M8 6l-6 6 6 6',
    box:      'M21 8l-9-5-9 5v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8',
    brief:    'M3 7h18v13H3z M8 7V4h8v3 M3 13h18',
    globe:    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20 M12 2a15 15 0 0 1 0 20 M12 2a15 15 0 0 0 0 20',
    chart:    'M4 21V10 M10 21V4 M16 21v-7 M22 21H2',
    palette:  'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 22z M7.5 10.5h.01 M12 7.5h.01 M16.5 10.5h.01',
    pause:    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M10 15V9 M14 15V9',
    music:    'M9 18V5l12-2v13 M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    passkey:  'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 12-6.9 M18 14v7 M15 18h6',
    desktop:  'M2 4h20v12H2z M8 20h8 M12 16v4',
    phone:    'M7 2h10v20H7z M11 18h2',
  };

  NF.icon = function (name, cls = '') {
    return '<svg class="icon ' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (P[name] || '') + '"/></svg>';
  };

  // Troca <i data-icon="nome"></i> pelo SVG correspondente
  NF.hydrateIcons = function (scope = document) {
    scope.querySelectorAll('i[data-icon]').forEach((el) => {
      el.outerHTML = NF.icon(el.dataset.icon, el.className);
    });
  };
})();
