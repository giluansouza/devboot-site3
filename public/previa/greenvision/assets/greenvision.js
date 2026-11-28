/* GreenVision preview — behaviour. Nothing here listens to scroll or reads layout while scrolling.
   Reveals: IntersectionObserver class toggles, only where CSS scroll timelines are missing.
   Video: plays on wide screens only, never with reduced motion or a data saver, pauses off screen. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- WhatsApp: provisional number (W1 pending). Preview shows the link, never opens it ---------- */
  var WA = '5587991402037';
  var MSG = { gv: 'Olá! Gostaria de saber como funciona a GreenVision.' };
  var toast = $('.toast'), tlink = $('.toast-link'), tx = $('.toast-x'), ttimer = 0, lastBtn = null;

  function closeToast(back) {
    toast.hidden = true;
    clearTimeout(ttimer);
    if (back && lastBtn) lastBtn.focus();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-wa]');
    if (!b) return;
    e.preventDefault();
    lastBtn = b;
    tlink.textContent = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(MSG[b.getAttribute('data-wa')] || MSG.gv);
    toast.hidden = false;
    tx.focus({ preventScroll: true });
    clearTimeout(ttimer);
    ttimer = setTimeout(function () { closeToast(false); }, 12000);
  });
  tx.addEventListener('click', function () { closeToast(true); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !toast.hidden) closeToast(true);
  });

  /* ---------- Theme: site-wide key devboot-tema ('escuro' | 'claro'; absent = follow the system) ---------- */
  var tbtn = $('.theme');
  function effective() {
    var t = root.getAttribute('data-theme');
    if (t === 'dark' || t === 'light') return t;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function label() { tbtn.setAttribute('aria-label', effective() === 'dark' ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'); }
  tbtn.addEventListener('click', function () {
    var next = effective() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('devboot-tema', next === 'dark' ? 'escuro' : 'claro'); } catch (e) {}
    label();
  });
  label();

  /* ---------- Motion. Armed only when the visitor has not asked for less. No scroll listener, no layout reads. ---------- */
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var sd = root.classList.contains('sd');
  var armed = !reduce.matches;
  var hasIO = 'IntersectionObserver' in window;
  if (armed) root.classList.add('mo');

  // Headlines into word masks (same technique as /previa/: each word rises out of its own mask)
  function split(el) {
    var i = 0;
    Array.prototype.slice.call(el.childNodes).forEach(function (k) {
      if (k.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      k.textContent.split(/(\s+)/).forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
        var w = document.createElement('span'), inner = document.createElement('span');
        w.className = 'w'; w.style.setProperty('--i', i++);
        inner.textContent = p; w.appendChild(inner); frag.appendChild(w);
      });
      el.replaceChild(frag, k);
    });
  }

  // The headline parts line by line as the page leaves the opening (neighbouring words moving opposite ways
  // would collide). Line membership is one read at load and again when the width changes; never while scrolling.
  var h1 = $('.hero h1');
  function lines() {
    var top = null, n = -1;
    $$('.w', h1).forEach(function (w) {
      var t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { n++; top = t; }
      w.style.setProperty('--dir', n % 2 ? 1 : -1);
    });
  }

  // Count-up for the proof panel: one rAF loop of about 1.8 s that ends; the final values are already in the markup.
  var counts = $$('[data-count]').map(function (el) {
    var big = el.classList.contains('big-n');
    return {
      el: el, to: parseFloat(el.getAttribute('data-count')), dec: +(el.getAttribute('data-dec') || 0),
      pre: el.getAttribute('data-pre') || '', suf: el.getAttribute('data-suf') || '',
      from: big ? 1150 : (el.closest('.row:nth-child(2)') ? 300 : 150), dur: big ? 650 : 1200
    };
  });
  function paint(c, v) { c.el.textContent = c.pre + v.toFixed(c.dec).replace('.', ',') + c.suf; }
  function countUp() {
    var t0 = 0;
    function frame(t) {
      if (!t0) t0 = t;
      var open = false;
      counts.forEach(function (c) {
        var p = Math.min(1, Math.max(0, (t - t0 - c.from) / c.dur));
        paint(c, c.to * (1 - Math.pow(1 - p, 4)));
        if (p < 1) open = true;
      });
      if (open) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (armed && hasIO) counts.forEach(function (c) { paint(c, 0); });

  // One observer, one-shot class toggles. .rv / .media / .stages only need it where scroll timelines are missing.
  var targets = $$('[data-split]').filter(function (el) { return !el.closest('.hero'); }).concat($$('.panel'));
  if (!sd) targets = targets.concat($$('.rv, .media, .stages'));
  function enter(el) {
    el.classList.add('in');
    if (el.classList.contains('panel') && armed) countUp();
  }
  if (armed) {
    $$('[data-split]').forEach(split);
    // the observer's first notification comes after layout, so no forced layout at load; it fires again on width changes
    if ('ResizeObserver' in window) new ResizeObserver(lines).observe(h1);
    if (hasIO) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { enter(en.target); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
      targets.forEach(function (el) { io.observe(el); });
    } else {
      targets.forEach(function (el) { el.classList.add('in'); });
    }
    // the opening: after the first frames, never held up by a slow load
    var started = false;
    var start = function () {
      if (started) return;
      started = true;
      root.classList.add('ready');
      if (!('ResizeObserver' in window)) lines();
      $$('.hero [data-split], .hero .rise').forEach(function (el) { el.classList.add('in'); });
    };
    requestAnimationFrame(function () { requestAnimationFrame(start); });
    setTimeout(start, 700);
  } else {
    $$('.rise').forEach(function (el) { el.classList.add('in'); });
  }

  // Loops (marquee, counting line, CTA ring) run only while on screen
  if (armed && hasIO) {
    var loops = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('off', !en.isIntersecting); });
    }, { threshold: 0 });
    $$('.hero, .marq, .sec-contact').forEach(function (el) { loops.observe(el); });
  }

  /* ---------- Click-to-play field videos (poster first; nothing downloads until the visitor asks) ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-video]'), function (fig) {
    var v = fig.querySelector('video'), b = fig.querySelector('.play'), want = false;
    function name() { return fig.querySelector('figcaption').textContent; }
    function apply() {
      var on = want && fig._vis !== false && !document.hidden;
      if (on) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
    }
    b.addEventListener('click', function () {
      if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
      want = !want;
      fig.classList.toggle('is-playing', want);
      b.setAttribute('aria-label', (want ? 'Pausar o vídeo: ' : 'Reproduzir o vídeo: ') + name());
      apply();
    });
    document.addEventListener('visibilitychange', apply);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { fig._vis = en[0].isIntersecting; apply(); }, { threshold: 0.1 }).observe(fig);
    }
  });

  /* ---------- Hero video: wide screens, no reduced motion, no data saver; pauses when off screen ---------- */
  var video = $('.hero-video'), vctl = $('.vctl');
  var wide = window.matchMedia('(min-width: 960px)');
  var conn = navigator.connection || {};
  var saver = conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType || '');
  var userPaused = false, visible = true, loaded = false;

  function sync() {
    if (!loaded) return;
    var want = visible && !userPaused && !document.hidden && !reduce.matches && wide.matches;
    if (want) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    else video.pause();
  }
  function startVideo() {
    if (loaded || reduce.matches || saver || !wide.matches) return;
    loaded = true;
    video.src = video.getAttribute('data-src');
    video.addEventListener('playing', function () { video.classList.add('on'); vctl.hidden = false; }, { once: true });
    video.addEventListener('error', function () { vctl.hidden = true; video.classList.remove('on'); });
    sync();
  }
  vctl.addEventListener('click', function () {
    userPaused = !userPaused;
    vctl.textContent = userPaused ? 'Reproduzir o vídeo' : 'Pausar o vídeo';
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', function () { if (reduce.matches) { video.pause(); vctl.hidden = true; video.classList.remove('on'); } });
  wide.addEventListener('change', function () { startVideo(); sync(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; sync(); }, { threshold: 0.05 }).observe($('.hero'));
  }
  // start after the page is interactive so the poster and text paint first
  if (document.readyState === 'complete') setTimeout(startVideo, 300);
  else window.addEventListener('load', function () { setTimeout(startVideo, 300); });
})();
