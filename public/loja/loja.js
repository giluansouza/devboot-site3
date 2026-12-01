/* Loja Devboot: enhancements only. Every page works without this file; it adds the photo counter,
   the sticky buy bar and the 404 WhatsApp text. The header (menu, settings, theme) is /assets/header/header.js. */
(function () {
  'use strict';
  /* ---- photo counter and thumbnails */
  var gal = document.getElementById('gal');
  if (gal) {
    var count = document.getElementById('count');
    var thumbs = document.querySelectorAll('[data-shot]');
    var n = gal.children.length;
    gal.addEventListener('scroll', function () {
      var i = Math.max(0, Math.min(n - 1, Math.round(gal.scrollLeft / gal.clientWidth)));
      if (count) count.textContent = (i + 1) + ' / ' + n;
      thumbs.forEach(function (t, k) { t.setAttribute('aria-current', String(k === i)); });
    }, { passive: true });
    thumbs.forEach(function (t) {
      t.addEventListener('click', function () {
        gal.scrollTo({ left: gal.clientWidth * Number(t.getAttribute('data-shot')) });
      });
    });
  }

  /* ---- sticky buy bar: appears once the main buttons have scrolled out above the screen
     (phone only; CSS hides it from 720 px). A scroll listener, not IntersectionObserver: the
     observer only fires when the buttons cross the screen, so a jump past them (a #fragment, a
     restored scroll position) would leave the bar hidden. */
  var sticky = document.getElementById('sticky');
  var target = document.getElementById('ctaMain');
  if (sticky && target) {
    var pendente = false;
    var atualizar = function () {
      pendente = false;
      var show = target.getBoundingClientRect().bottom <= 0;
      sticky.hidden = !show;
      document.body.classList.toggle('has-sticky', show);
    };
    window.addEventListener('scroll', function () {
      if (!pendente) { pendente = true; requestAnimationFrame(atualizar); }
    }, { passive: true });
    atualizar();
  }

  /* ---- 404: put the address that failed into the WhatsApp message (the template is in the page) */
  var wa404 = document.getElementById('wa404');
  if (wa404) {
    var base = wa404.getAttribute('data-wa-base');
    var modelo = wa404.getAttribute('data-wa-modelo');
    if (base && modelo) wa404.href = base + encodeURIComponent(modelo.replace('{endereco}', location.pathname));
  }
})();
