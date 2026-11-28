/* Devboot site header: the Menu overlay and the settings panel (theme, language where the page has it, motion).
   Shared by the home, /en/ and the shop (/loja/). No library. The choice is stored under the site-wide keys
   devboot-tema and devboot-movimento; each page's inline <head> script reads them before first paint.
   The home reveals its scroll animations when motion goes back to "normal": it listens for the event below. */
(function () {
  'use strict';
  var root = document.documentElement;
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function calm() { return root.getAttribute('data-motion') === 'menos'; }
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Menu ---------- */
  var menu = $('#menu'), mbtn = $('.menu-btn'), mlabel = $('.menu-btn-t');
  function openMenu() {
    menu.hidden = false;
    mbtn.setAttribute('aria-expanded', 'true'); mlabel.textContent = mbtn.getAttribute('data-label-close');
    document.body.classList.add('menu-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { menu.classList.add('open'); }); });
    var first = $('a', menu); if (first) first.focus({ preventScroll: true });
  }
  function closeMenu(back) {
    menu.classList.remove('open');
    mbtn.setAttribute('aria-expanded', 'false'); mlabel.textContent = mbtn.getAttribute('data-label-open');
    document.body.classList.remove('menu-open');
    setTimeout(function () { if (!menu.classList.contains('open')) menu.hidden = true; }, calm() ? 0 : 700);
    if (back) mbtn.focus();
  }
  mbtn.addEventListener('click', function () { if (mbtn.getAttribute('aria-expanded') === 'true') closeMenu(true); else openMenu(); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (mbtn.getAttribute('aria-expanded') === 'true') closeMenu(true);
    if (dbtn.getAttribute('aria-expanded') === 'true') toggleDial(false, true);
  });
  // keep Tab inside the open menu: the close button sits before the menu in the DOM, so the cycle is explicit
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || mbtn.getAttribute('aria-expanded') !== 'true') return;
    var f = [mbtn].concat($$('a, button', menu));
    var i = f.indexOf(document.activeElement);
    var n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
    e.preventDefault();
    f[n].focus();
  });

  /* ---------- Settings panel ("Aa", in the header): theme, language, motion. No colour option: red is fixed. ---------- */
  var dbtn = $('.dial-btn'), dpanel = $('#dial-panel'), dx = $('.dial-x');
  function toggleDial(open, back) {
    dpanel.hidden = !open;
    dbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open && back) dbtn.focus();
  }
  dbtn.addEventListener('click', function () { toggleDial(dpanel.hidden); });
  dx.addEventListener('click', function () { toggleDial(false, true); });
  document.addEventListener('click', function (e) {
    if (!dpanel.hidden && !e.target.closest('.dial')) toggleDial(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !dpanel.hidden) toggleDial(false, true);
  });

  function current(set) {
    if (set === 'tema') { var t = root.getAttribute('data-theme'); return t === 'dark' ? 'escuro' : t === 'light' ? 'claro' : 'auto'; }
    return calm() ? 'menos' : 'normal';
  }
  function paint() {
    $$('.seg[data-set]').forEach(function (g) {
      var cur = current(g.getAttribute('data-set'));
      $$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-val') === cur ? 'true' : 'false'); });
    });
  }
  $$('.seg[data-set]').forEach(function (g) {
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var set = g.getAttribute('data-set'), val = b.getAttribute('data-val');
      if (set === 'tema') {
        if (val === 'auto') { root.removeAttribute('data-theme'); store('devboot-tema', null); }
        else { root.setAttribute('data-theme', val === 'escuro' ? 'dark' : 'light'); store('devboot-tema', val); }
      } else {
        if (val === 'menos') root.setAttribute('data-motion', 'menos'); else root.removeAttribute('data-motion');
        store('devboot-movimento', val);
        document.dispatchEvent(new CustomEvent('devboot:movimento', { detail: val }));
      }
      paint();
    });
  });
  paint();

  /* The language links are plain navigation. The section you are on (#produtos...) travels with you: the ids are the same in both pages. */
  $$('.seg[data-set="lingua"] a').forEach(function (a) {
    a.addEventListener('click', function () { if (location.hash) a.href = a.getAttribute('href') + location.hash; });
  });
})();
