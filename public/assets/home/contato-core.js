/* Devboot home · contact chat · LOGIC ONLY. No DOM, no storage, no globals beyond DevbootContato.
   The view (contato.js) renders what this module decides, so the Devboot AI can later answer in the same
   box by replacing the flow, not the box. Rules and limits: docs/home-contato-branch-table.md.
   Loaded by the page as a plain script and by node (tests/home/) as a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DevbootContato = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ENDPOINT = 'https://api.web3forms.com/submit';
  var WA_NUMBER = '5587991402037';
  var L = { nameMin: 2, nameMax: 80, emailMax: 254, msgMin: 5, msgMax: 1500, waText: 600, timeout: 15000 };

  function clean(s) { return String(s == null ? '' : s).replace(/[ \t]+/g, ' ').trim(); }

  /* ---------- validators: { ok:true, value } or { ok:false, error } ---------- */
  function validateName(raw) {
    var v = clean(raw).replace(/\s*\n\s*/g, ' ');
    if (!v) return { ok: false, error: 'empty' };
    if (v.length < L.nameMin) return { ok: false, error: 'short' };
    if (v.length > L.nameMax) return { ok: false, error: 'long' };
    return { ok: true, value: v };
  }

  function validatePhone(raw) {
    var t = String(raw == null ? '' : raw).trim();
    if (!t) return { ok: false, error: 'empty' };
    if (!/^[+\d\s().-]+$/.test(t)) return { ok: false, error: 'invalid' };
    var plus = t.charAt(0) === '+';
    var d = t.replace(/\D/g, '');
    if (!d || /^(\d)\1+$/.test(d)) return { ok: false, error: 'invalid' };
    var br = !plus || d.indexOf('55') === 0;
    if (!br) { // international: E.164 allows up to 15 digits
      if (d.length < 8 || d.length > 15) return { ok: false, error: 'invalid' };
      return { ok: true, value: '+' + d, display: '+' + d };
    }
    if (d.length >= 12 && d.indexOf('55') === 0) d = d.slice(2); // country code (55 alone could be DDD 55)
    if ((d.length !== 10 && d.length !== 11) || !/^[1-9][1-9]/.test(d)) return { ok: false, error: 'invalid' };
    if (d.length === 11 && d.charAt(2) !== '9') return { ok: false, error: 'invalid' };
    if (d.length === 10 && d.charAt(2) === '0') return { ok: false, error: 'invalid' };
    if (d.length === 10 && d.charAt(2) === '1') return { ok: false, error: 'invalid' };
    var ddd = d.slice(0, 2), n = d.slice(2);
    var cut = n.length - 4;
    return { ok: true, value: '55' + d, display: '+55 ' + ddd + ' ' + n.slice(0, cut) + '-' + n.slice(cut) };
  }

  function validateEmail(raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return { ok: false, error: 'empty' };
    if (v.length > L.emailMax || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { ok: false, error: 'invalid' };
    return { ok: true, value: v };
  }

  function validateMessage(raw) {
    var v = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
    if (!v) return { ok: false, error: 'empty' };
    if (v.length > L.msgMax) return { ok: false, error: 'long', length: v.length };
    if (v.length < L.msgMin) return { ok: false, error: 'short' };
    return { ok: true, value: v };
  }

  /* ---------- the flow: name → phone → e-mail → message → summary; edit returns to the summary ----------
     Phone can be skipped; then the e-mail is required. With a phone, the e-mail is optional. */
  function createFlow() {
    var f = {
      step: 'name', editing: false,
      data: { name: '', phone: '', email: '', message: '' }
    };
    var ORDER = ['name', 'phone', 'email', 'message'];

    function hasContact() { return !!(f.data.phone || f.data.email); }
    function advance() {
      if (f.editing) {
        if (!hasContact()) { f.step = 'email'; return; }
        f.editing = false; f.step = 'summary'; return;
      }
      var i = ORDER.indexOf(f.step);
      f.step = i < ORDER.length - 1 ? ORDER[i + 1] : 'summary';
    }
    function result(r) { r.step = f.step; return r; }

    f.canSkip = function () { return f.step === 'phone' || (f.step === 'email' && !!f.data.phone); };
    f.current = function () { return f.editing && ORDER.indexOf(f.step) > -1 ? (f.data[f.step] || '') : ''; };
    f.answer = function (raw) {
      var r;
      if (f.step === 'name') r = validateName(raw);
      else if (f.step === 'phone') r = validatePhone(raw);
      else if (f.step === 'email') {
        r = validateEmail(raw);
        if (!r.ok && r.error === 'empty' && f.data.phone) { f.data.email = ''; advance(); return result({ ok: true, skipped: true }); }
      }
      else if (f.step === 'message') r = validateMessage(raw);
      else return result({ ok: false, error: 'step' });
      if (!r.ok) return result(r);
      f.data[f.step] = f.step === 'phone' ? r.display : r.value;
      advance();
      return result({ ok: true });
    };
    f.skip = function () {
      if (!f.canSkip()) return result({ ok: false, error: f.step === 'email' ? 'empty' : 'step' });
      f.data[f.step] = '';
      advance();
      return result({ ok: true, skipped: true });
    };
    f.edit = function () { if (f.step !== 'summary') return result({ ok: false }); f.editing = true; f.step = 'pick'; return result({ ok: true }); };
    f.pick = function (field) { if (f.step !== 'pick' || ORDER.indexOf(field) < 0) return result({ ok: false }); f.step = field; return result({ ok: true }); };
    /* leave the edit without changing anything (not possible while no channel is left) */
    f.back = function () { if (!f.editing || !hasContact()) return result({ ok: false }); f.editing = false; f.step = 'summary'; return result({ ok: true }); };
    f.summary = function () { return { name: f.data.name, phone: f.data.phone, email: f.data.email, message: f.data.message }; };
    return f;
  }

  /* ---------- what leaves the page ---------- */
  function buildPayload(d, accessKey, lang) {
    var p = {
      access_key: accessKey,
      subject: 'Contato pelo site - ' + d.name,
      from_name: 'Site Devboot',
      name: d.name
    };
    if (d.email) p.email = d.email;
    p.whatsapp = d.phone || 'nao informado';
    p.message = d.message;
    p.idioma = lang;
    return p;
  }

  function waUrl(greeting, message) {
    var m = String(message || '').trim();
    if (m.length > L.waText) m = m.slice(0, L.waText) + '…';
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(m ? greeting + '\n\n' + m : greeting);
  }

  /* One sender per page. A second send while one is in flight, or after success, is ignored. */
  function createSender(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? fetch.bind(root_()) : null);
    var timeoutMs = opts.timeoutMs || L.timeout;
    var inflight = false, done = false;

    function root_() { return typeof self !== 'undefined' ? self : globalThis; }

    function send(payload, o) {
      if (o && o.honeypot) { done = true; return Promise.resolve({ ok: true, silent: true }); }
      if (done || inflight) return Promise.resolve({ ok: true, ignored: true });
      inflight = true;
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeoutMs);
      var finish = function (r) { clearTimeout(timer); inflight = false; if (r.ok) done = true; return r; };
      var net = { ok: false, kind: 'network' }, srv = { ok: false, kind: 'server' };
      return Promise.resolve()
        .then(function () {
          return fetchImpl(opts.endpoint || ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctl ? ctl.signal : undefined
          });
        })
        .then(function (res) {
          return Promise.resolve().then(function () { return res.json(); })
            .then(function (d) { return res.ok && d && d.success === true ? { ok: true } : srv; }, function () { return srv; });
        }, function () { return net; })
        .then(finish);
    }
    return { send: send };
  }

  return {
    ENDPOINT: ENDPOINT, WA_NUMBER: WA_NUMBER, LIMITS: L,
    validateName: validateName, validatePhone: validatePhone, validateEmail: validateEmail, validateMessage: validateMessage,
    createFlow: createFlow, buildPayload: buildPayload, waUrl: waUrl, createSender: createSender
  };
});
