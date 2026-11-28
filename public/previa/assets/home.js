/* Devboot home, preview (base: prototype 3). No library and no scroll listener: scroll-linked motion is CSS
   (animation-timeline, on the compositor); this script only splits headings into words, toggles
   one-shot reveal classes through IntersectionObserver, and runs the menu, toast and settings. */
(function () {
  'use strict';
  var root = document.documentElement;
  var WA = '5587991402037';
  /* Messages: plan/context only (contexto-devboot-ai, "Etapa dos links"). "software", "automacao" and
     "seguranca" have no line of their own yet, so they fall back to the general one below. */
  var MSG = {
    devboot: 'Olá! Vim pelo site e gostaria de falar com a Devboot.',
    one: 'Olá! Gostaria de saber mais sobre o Devboot One.',
    greenvision: 'Olá! Gostaria de saber como funciona a GreenVision.'
  };

  /* ---------- Language: Portuguese is the markup, English is a dictionary (i18n-en.js) swapped in by data-i18n ---------- */
  var EN = window.DEVBOOT_EN || {};
  var lang = root.lang === 'en' ? 'en' : 'pt';
  function tr(key, pt) { return lang === 'en' && EN[key] != null ? EN[key] : pt; }
  function applyLang(l) {
    lang = l === 'en' ? 'en' : 'pt';
    root.lang = lang === 'en' ? 'en' : 'pt-BR';
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      if (el._pt === undefined) el._pt = el.innerHTML;
      var v = tr(el.getAttribute('data-i18n'), el._pt);
      if (el.innerHTML !== v) el.innerHTML = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-attr]'), function (el) {
      el._ptA = el._ptA || {};
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var i = pair.indexOf(':'), name = pair.slice(0, i), key = pair.slice(i + 1);
        if (el._ptA[name] === undefined) el._ptA[name] = el.getAttribute(name);
        el.setAttribute(name, tr(key, el._ptA[name]));
      });
    });
  }
  applyLang(lang);   // before the headings are split into words below
  root.classList.toggle('i18n-wait', false);

  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function calm() { return root.getAttribute('data-motion') === 'menos'; }
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Split headings into word masks (keeps inline children such as .q intact) ---------- */
  function split(el) {
    var i = 0;
    function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (k) {
        if (k.nodeType === 3) {
          var parts = k.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var inner = document.createElement('span'); inner.textContent = p;
            w.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, k);
        } else if (k.nodeType === 1 && k.classList.contains('q')) {
          var w = document.createElement('span'); w.className = 'w';
          w.style.setProperty('--i', i++);
          node.replaceChild(w, k);
          var inner = document.createElement('span'); inner.appendChild(k); w.appendChild(inner);
        } else if (k.nodeType === 1) {
          walk(k);
        }
      });
    }
    walk(el);
    el.style.setProperty('--n', i);
  }
  $$('[data-split]').forEach(split);

  /* ---------- Reveal on enter ---------- */
  var revealTargets = $$('.rise, .mask, [data-split], .ch-head, .foot-mark');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    revealTargets.forEach(function (el) {
      if (el.closest('.hero')) return; // the hero plays on load
      io.observe(el);
    });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('in'); });
  }

  function start() {
    root.classList.add('ready');
    $$('.hero .rise').forEach(function (el) { el.classList.add('in'); });
  }
  if (document.fonts && document.fonts.ready) {
    var started = false;
    var go = function () { if (!started) { started = true; requestAnimationFrame(start); } };
    document.fonts.ready.then(go);
    setTimeout(go, 700); // never hold the opening hostage to a slow font
  } else { start(); }

  /* ---------- Menu ---------- */
  var menu = $('#menu'), mbtn = $('.menu-btn'), mlabel = $('.menu-btn-t');
  function openMenu() {
    menu.hidden = false;
    mbtn.setAttribute('aria-expanded', 'true'); mlabel.textContent = tr('menu.close', 'Fechar');
    document.body.classList.add('menu-open');
    requestAnimationFrame(function () { requestAnimationFrame(function () { menu.classList.add('open'); }); });
    var first = $('a', menu); if (first) first.focus({ preventScroll: true });
  }
  function closeMenu(back) {
    menu.classList.remove('open');
    mbtn.setAttribute('aria-expanded', 'false'); mlabel.textContent = tr('menu.open', 'Menu');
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

  /* ---------- WhatsApp: in the prototype, show the composed link instead of opening it ---------- */
  var toast = $('.toast'), tlink = $('.toast-link'), tclose = $('.toast-x'), ttimer = 0, lastBtn = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-wa]');
    if (!b) return;
    e.preventDefault();
    if (b.closest('.menu')) closeMenu(false);
    lastBtn = b;
    var key = b.getAttribute('data-wa');
    var msg = tr('wa.' + (MSG[key] ? key : 'devboot'), MSG[key] || MSG.devboot);
    tlink.textContent = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
    toast.hidden = false;
    clearTimeout(ttimer);
    ttimer = setTimeout(function () { toast.hidden = true; }, 9000);
  });
  tclose.addEventListener('click', function () { toast.hidden = true; clearTimeout(ttimer); if (lastBtn) lastBtn.focus(); });

  /* ---------- Settings dial ---------- */
  var dbtn = $('.dial-btn'), dpanel = $('#dial-panel');
  function toggleDial(open, back) {
    dpanel.hidden = !open;
    dbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open && back) dbtn.focus();
  }
  dbtn.addEventListener('click', function () { toggleDial(dpanel.hidden); });
  document.addEventListener('click', function (e) {
    if (!dpanel.hidden && !e.target.closest('.dial')) toggleDial(false);
  });

  function current(set) {
    if (set === 'lingua') return lang;
    if (set === 'cor') return root.getAttribute('data-cor') === 'vermelho' ? 'vermelho' : 'limao';
    if (set === 'tema') { var t = root.getAttribute('data-theme'); return t === 'dark' ? 'escuro' : t === 'light' ? 'claro' : 'auto'; }
    return calm() ? 'menos' : 'normal';
  }
  function paint() {
    $$('.seg').forEach(function (g) {
      var cur = current(g.getAttribute('data-set'));
      $$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-val') === cur ? 'true' : 'false'); });
    });
  }
  $$('.seg').forEach(function (g) {
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var set = g.getAttribute('data-set'), val = b.getAttribute('data-val');
      if (set === 'lingua') {
        store('devboot-lingua', val === 'en' ? 'en' : 'pt');
        applyLang(val);
        // headings are word masks: rebuild them from the new text (they keep their .in state)
        $$('[data-split]').forEach(split);
        var isOpen = mbtn.getAttribute('aria-expanded') === 'true';
        mlabel.textContent = isOpen ? tr('menu.close', 'Fechar') : tr('menu.open', 'Menu');
      } else if (set === 'cor') {
        root.setAttribute('data-cor', val); store('devboot-cor', val);
      } else if (set === 'tema') {
        if (val === 'auto') { root.removeAttribute('data-theme'); store('devboot-tema', null); }
        else { root.setAttribute('data-theme', val === 'escuro' ? 'dark' : 'light'); store('devboot-tema', val); }
      } else {
        if (val === 'menos') root.setAttribute('data-motion', 'menos'); else root.removeAttribute('data-motion');
        store('devboot-previa-movimento', val);
        if (val === 'normal') { $$('.rise, .mask, [data-split], .ch-head, .foot-mark').forEach(function (el) { el.classList.add('in'); }); }
      }
      paint();
    });
  });
  paint();

  /* ---------- Row images ----------
     Pointer with hover: one cursor follower (.peek) holds a stacked <img> per row; hovering or focusing a row
     reveals its own. Images are fetched when the page is idle (or on the first pointer entry), so the first
     hover is instant. The follower moves with transform only: pointermove stores two numbers, one rAF writes
     one transform per frame, and nothing is measured in the loop (sizes are cached on resize).
     Touch: no hover, so the rows carry their images and CSS reveals them on scroll (view timeline). Only where
     that is unsupported do we flip .on with an IntersectionObserver. */
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!fine && 'IntersectionObserver' in window && !(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'))) {
    var band = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('on', e.isIntersecting); });
    }, { rootMargin: '-30% 0px -30% 0px', threshold: 0 });
    $$('.ix').forEach(function (el) { band.observe(el); });
  }
  if (fine) {
    var peek = $('.peek');
    var imgs = {}, loaded = false, cur = null;
    var px = -999, py = -999, tx = -999, ty = -999, pRaf = 0, active = null;
    var vw = 0, vh = 0, pw = 300;
    var measure = function () { vw = window.innerWidth; vh = window.innerHeight; pw = peek.offsetWidth || pw; };
    measure();
    window.addEventListener('resize', measure);

    var preload = function () {
      if (loaded) return;
      loaded = true;
      $$('[data-peek]').forEach(function (el) {
        var src = el.getAttribute('data-peek');
        if (!src || imgs[src]) return;
        var im = new Image();
        im.alt = ''; im.decoding = 'async'; im.src = src;
        if (im.decode) im.decode().catch(function () {});
        peek.appendChild(im);
        imgs[src] = im;
      });
    };
    var idle = function () { if (window.requestIdleCallback) requestIdleCallback(preload, { timeout: 3000 }); else setTimeout(preload, 1500); };
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle);

    var pLoop = function () {
      pRaf = 0;
      var k = calm() ? 1 : 0.16;
      px += (tx - px) * k; py += (ty - py) * k;
      var h = cur && cur.naturalWidth ? pw * cur.naturalHeight / cur.naturalWidth : pw * 0.625;
      var x = px + 28;
      if (x + pw > vw - 12) x = px - 28 - pw;   // flip to the cursor's left near the right edge
      var y = Math.max(8, Math.min(py - h / 2, vh - h - 8));
      peek.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (active && (Math.abs(tx - px) > 0.5 || Math.abs(ty - py) > 0.5)) pRaf = requestAnimationFrame(pLoop);
    };
    var show = function (el, x, y, jump) {
      preload();
      var im = imgs[el.getAttribute('data-peek')];
      if (!im) return;
      active = el;
      if (cur && cur !== im) cur.classList.remove('on');
      cur = im; im.classList.add('on');
      tx = x; ty = y;
      if (px < -900 || jump) { px = tx; py = ty; }
      peek.classList.add('on');
      if (!pRaf) pRaf = requestAnimationFrame(pLoop);
    };
    var hide = function (el) {
      if (active !== el) return;
      active = null;
      peek.classList.remove('on');
      if (cur) cur.classList.remove('on');
    };
    $$('.ix, .work[data-peek]').forEach(function (el) {
      el.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') show(el, e.clientX, e.clientY); });
      el.addEventListener('pointermove', function (e) { if (active !== el) return; tx = e.clientX; ty = e.clientY; if (!pRaf) pRaf = requestAnimationFrame(pLoop); });
      el.addEventListener('pointerleave', function () { hide(el); });
      // keyboard: focusing the row shows its image, parked on the right of the row (one read per focus, never per frame)
      el.addEventListener('focusin', function (e) {
        if (!e.target.matches || !e.target.matches(':focus-visible')) return;
        measure();
        var r = el.getBoundingClientRect();
        show(el, Math.max(24, r.right - pw - 80), r.top + r.height / 2, true);
      });
      el.addEventListener('focusout', function () { hide(el); });
    });

    $$('.magnet').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        if (calm()) return;
        var r = b.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * 0.18, dy = (e.clientY - (r.top + r.height / 2)) * 0.3;
        b.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }
})();
