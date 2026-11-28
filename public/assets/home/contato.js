/* Devboot home · contact chat · VIEW. Renders what contato-core.js decides; holds no rules of its own.
   Lines come from the page (<script type="application/json" id="contato-i18n">), so / and /en/ each own their language.
   Nothing is written to the browser: state lives in memory and a reload starts over.
   Built to be answered by the Devboot AI later: say() / acts() / ask() are the only things that touch the box, so an AI
   turn is a different source of lines and actions, not a different box. Rules and limits: docs/home-contato-branch-table.md. */
(function () {
  'use strict';
  var C = window.DevbootContato;
  var box = document.getElementById('chat');
  var cat = document.getElementById('contato-i18n');
  if (!C || !box || !cat) return;

  /* Web3Forms access key of the company inbox; the same one the previous home used. */
  var ACCESS_KEY = '2672bcd1-5b42-45ef-9fad-99537be95535';
  var T = JSON.parse(cat.textContent);
  var LANG = document.documentElement.lang === 'en' ? 'en' : 'pt-BR';
  var calm = function () { return document.documentElement.getAttribute('data-motion') === 'menos'; };

  var log = box.querySelector('.chat-log');
  var actsEl = box.querySelector('.chat-acts');
  var form = box.querySelector('.chat-form');
  var inText = form.querySelector('input.chat-in');
  var inArea = form.querySelector('textarea.chat-in');
  var next = form.querySelector('.btn');
  var count = form.querySelector('.chat-count');
  var honey = form.querySelector('.hp');

  var flow = C.createFlow();
  var sender = C.createSender();
  var ctl = inText;
  var touched = false;   // no focus is moved, and the page is not scrolled, until the visitor acts
  var sending = false;
  var done = false;
  var statusEl = null;

  var fill = function (s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o && o[k] != null ? o[k] : m; }); };

  /* ---------- the three things that touch the box ---------- */
  function say(who, text, extra) {
    var el = document.createElement('div');
    el.className = 'msg msg--' + who + (extra ? ' msg--' + extra : '');
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }
  function acts(list) {
    actsEl.textContent = '';
    list.forEach(function (a) {
      var el = document.createElement(a.href ? 'a' : 'button');
      el.className = 'chip' + (a.go ? ' chip--go' : '');
      el.textContent = a.label;
      if (a.href) { el.href = a.href; el.target = '_blank'; el.rel = 'noopener'; }
      else { el.type = 'button'; el.addEventListener('click', function () { touched = true; a.run(); }); }
      actsEl.appendChild(el);
    });
  }
  function input(step) {
    if (!step) { form.hidden = true; return; }
    form.hidden = false;
    var area = step === 'message';
    inText.hidden = area; inArea.hidden = !area;
    ctl = area ? inArea : inText;
    ctl.setAttribute('aria-label', T['l_' + step]);
    ctl.placeholder = T['ph_' + step];
    if (!area) {
      inText.type = step === 'email' ? 'email' : step === 'phone' ? 'tel' : 'text';
      inText.setAttribute('autocomplete', step === 'email' ? 'email' : step === 'phone' ? 'tel' : 'name');
      inText.setAttribute('inputmode', step === 'email' ? 'email' : step === 'phone' ? 'tel' : 'text');
    }
    ctl.value = flow.current();
    ctl.removeAttribute('aria-invalid');
    updateCount();
    if (touched) { ctl.focus({ preventScroll: true }); reveal(); }
  }
  function reveal() { box.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
  function updateCount() {
    var n = ctl === inArea ? inArea.value.length : 0, max = C.LIMITS.msgMax;
    count.hidden = n < max * 0.8;
    count.setAttribute('data-over', n > max ? 'true' : 'false');
    count.textContent = fill(T.count, { n: n, max: max });
  }

  /* ---------- the questions ---------- */
  function ask() {
    var st = flow.step;
    acts([]);
    if (st === 'name') { say('bot', T.q_name); input('name'); }
    else if (st === 'phone') {
      say('bot', fill(T.q_phone, { name: flow.data.name })); input('phone');
      acts([{ label: T.btn_skip_phone, run: function () { onSkip(); } }].concat(backAct()));
    }
    else if (st === 'email') {
      say('bot', flow.data.phone ? T.q_email_opt : T.q_email_req); input('email');
      acts((flow.canSkip() ? [{ label: T.btn_skip_email, run: function () { onSkip(); } }] : []).concat(backAct()));
    }
    else if (st === 'message') { say('bot', T.q_message); input('message'); acts(backAct()); }
    else if (st === 'pick') {
      say('bot', T.q_pick); input(null);
      acts(['name', 'phone', 'email', 'message'].map(function (f) {
        return { label: T['f_' + f], run: function () { say('me', T['f_' + f]); flow.pick(f); ask(); } };
      }).concat([{ label: T.btn_back, run: function () { flow.back(); flow.step === 'summary' && ask(); } }]));
      focusFirstAct();
    }
    else if (st === 'summary') { summary(); input(null); summaryActs(); focusFirstAct(); }
  }
  /* "Voltar" appears only while editing a field and only if a way to answer us is left */
  function backAct() {
    if (!flow.editing || !(flow.data.phone || flow.data.email)) return [];
    return [{ label: T.btn_back, run: function () { flow.back(); ask(); } }];
  }
  function focusFirstAct() { if (touched) { var b = actsEl.querySelector('button, a'); if (b) b.focus({ preventScroll: true }); reveal(); } }

  function summary() {
    var s = flow.summary();
    var el = document.createElement('div');
    el.className = 'msg msg--bot';
    el.appendChild(document.createTextNode(T.summary_h));
    var dl = document.createElement('dl'); dl.className = 'sum';
    [['name', s.name], ['phone', s.phone], ['email', s.email], ['message', s.message]].forEach(function (p) {
      var dt = document.createElement('dt'); dt.textContent = T['f_' + p[0]];
      var dd = document.createElement('dd'); dd.textContent = p[1] || T.none;
      dl.appendChild(dt); dl.appendChild(dd);
    });
    el.appendChild(dl);
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }
  function summaryActs() {
    acts([
      { label: T.btn_send, go: true, run: function () { send(); } },
      { label: T.btn_edit, run: function () { say('me', T.btn_edit); flow.edit(); ask(); } }
    ]);
  }

  /* ---------- answering ---------- */
  function onSkip() {
    var step = flow.step;
    var r = flow.skip();
    if (!r.ok) { say('bot', T['err_' + step + '_empty'], 'err'); return; }
    say('me', step === 'phone' ? T.btn_skip_phone : T.btn_skip_email);
    ask();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    touched = true;
    if (sending || done) return;
    var step = flow.step, raw = ctl.value;
    var r = flow.answer(raw);
    if (!r.ok) {
      say('bot', fill(T['err_' + step + '_' + r.error], { n: r.length, max: C.LIMITS.msgMax }), 'err');
      ctl.setAttribute('aria-invalid', 'true');
      ctl.focus({ preventScroll: true });
      return;
    }
    say('me', r.skipped ? T.btn_skip_email : flow.data[step]);
    ask();
  });
  inArea.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); }
  });
  [inText, inArea].forEach(function (el) {
    el.addEventListener('input', function () { el.removeAttribute('aria-invalid'); updateCount(); });
  });

  /* ---------- sending ---------- */
  function lock(on) {
    Array.prototype.forEach.call(actsEl.querySelectorAll('button'), function (b) { b.disabled = on; });
  }
  function send() {
    if (sending || done) return;          // one request at a time, none after success
    sending = true; lock(true);
    if (statusEl) statusEl.remove();
    statusEl = say('bot', T.sending, 'note');
    var payload = C.buildPayload(flow.summary(), ACCESS_KEY, LANG);
    sender.send(payload, { honeypot: honey.value }).then(function (r) {
      sending = false;
      if (r.ignored) return;
      if (statusEl) { statusEl.remove(); statusEl = null; }
      if (r.ok) {
        done = true; input(null); acts([]);
        say('bot', T.sent);
        return;
      }
      lock(false);
      say('bot', r.kind === 'network' ? T.err_network : T.err_server, 'err');
      acts([
        { label: T.btn_retry, go: true, run: function () { send(); } },
        { label: T.btn_wa, href: C.waUrl(T.wa_greeting, flow.data.message) },
        { label: T.btn_edit, run: function () { say('me', T.btn_edit); flow.edit(); ask(); } }
      ]);
      focusFirstAct();
    });
  }

  /* ---------- start: the privacy line first, then the first question. No focus, no scroll. ---------- */
  box.setAttribute('aria-label', T.chat_label);
  log.setAttribute('aria-label', T.log_label);
  next.textContent = T.btn_next;
  say('bot', T.privacy, 'note');
  ask();
})();
