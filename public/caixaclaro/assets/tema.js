(function () {
  'use strict';
  var root = document.documentElement;
  function $(s, c) { return (c || document).querySelector(s); }
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  /* ---------- Theme: auto -> claro -> escuro, site-wide key devboot-tema ---------- */
  var tbtn = $('.theme'), tlab = $('.theme-t', tbtn);
  var LABEL = { auto: 'Auto', claro: 'Claro', escuro: 'Escuro' };
  var NAME = { auto: 'automático', claro: 'claro', escuro: 'escuro' };
  function themeNow() { var t = root.getAttribute('data-theme'); return t === 'dark' ? 'escuro' : t === 'light' ? 'claro' : 'auto'; }
  function paintTheme() {
    var t = themeNow();
    tlab.textContent = LABEL[t];
    tbtn.setAttribute('aria-label', 'Tema: ' + NAME[t] + '. Alternar tema.');
  }
  tbtn.addEventListener('click', function () {
    var next = { auto: 'claro', claro: 'escuro', escuro: 'auto' }[themeNow()];
    if (next === 'auto') { root.removeAttribute('data-theme'); store('devboot-tema', null); }
    else { root.setAttribute('data-theme', next === 'escuro' ? 'dark' : 'light'); store('devboot-tema', next); }
    paintTheme();
  });
  paintTheme();
  tbtn.hidden = false;
})();
