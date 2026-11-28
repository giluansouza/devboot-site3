// Branch-table tests for the home contact chat logic (docs/home-contato-branch-table.md).
// Run from the repository root:  node --test tests/home/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../../public/assets/home/contato-core.js');

// ---------- Name (N1-N4) ----------
test('N1 empty or blank name is refused', () => {
  assert.deepEqual(C.validateName(''), { ok: false, error: 'empty' });
  assert.deepEqual(C.validateName('   \n '), { ok: false, error: 'empty' });
});
test('N2 one-character name is too short', () => {
  assert.equal(C.validateName('A').error, 'short');
});
test('N3 name over 80 characters is too long', () => {
  assert.equal(C.validateName('a'.repeat(81)).error, 'long');
  assert.equal(C.validateName('a'.repeat(80)).ok, true);
});
test('N4 valid name is trimmed and inner spaces collapsed', () => {
  assert.deepEqual(C.validateName('  Maria   Souza '), { ok: true, value: 'Maria Souza' });
});

// ---------- Phone (P1-P8) ----------
test('P1 empty phone is refused', () => {
  assert.deepEqual(C.validatePhone(' '), { ok: false, error: 'empty' });
});
test('P2 Brazilian formats, with or without 55, normalise to one value', () => {
  for (const raw of ['87991402037', '(87) 99140-2037', '87 9 9140 2037', '+55 87 99140-2037', '5587991402037', '87.99140.2037']) {
    const r = C.validatePhone(raw);
    assert.equal(r.ok, true, raw);
    assert.equal(r.value, '5587991402037', raw);
    assert.equal(r.display, '+55 87 99140-2037', raw);
  }
});
test('P3 ten-digit number is accepted', () => {
  const r = C.validatePhone('8791402037');
  assert.equal(r.ok, true);
  assert.equal(r.value, '558791402037');
  assert.equal(r.display, '+55 87 9140-2037');
});
test('P4 numbers that are not Brazilian phones are refused', () => {
  for (const raw of ['991402037', '123', '5587991402037123', '00991402037', '01991402037', '87891402037', '(87) 9914-020']) {
    assert.deepEqual(C.validatePhone(raw), { ok: false, error: 'invalid' }, raw);
  }
});
test('P5 letters make the number invalid', () => {
  assert.equal(C.validatePhone('abc').error, 'invalid');
  assert.equal(C.validatePhone('87 99140-2O37').error, 'invalid');
});
test('P6 international number is accepted', () => {
  const r = C.validatePhone('+1 202 555 0100');
  assert.equal(r.ok, true);
  assert.equal(r.value, '+12025550100');
  assert.equal(r.display, '+12025550100');
  assert.equal(C.validatePhone('+1 202').ok, false);
  assert.equal(C.validatePhone('+' + '1'.repeat(16)).ok, false);
});
test('P8 all-identical digits are junk', () => {
  assert.equal(C.validatePhone('11111111111').error, 'invalid');
});

// ---------- E-mail (E1-E5) ----------
test('E3 malformed e-mail is refused', () => {
  for (const raw of ['maria@', 'maria@x', 'a b@c.com', '@c.com', 'maria.com']) {
    assert.equal(C.validateEmail(raw).error, 'invalid', raw);
  }
});
test('E4 valid e-mail is trimmed, case kept', () => {
  assert.deepEqual(C.validateEmail(' Maria@Empresa.com.br '), { ok: true, value: 'Maria@Empresa.com.br' });
});
test('E5 e-mail over 254 characters is invalid', () => {
  assert.equal(C.validateEmail('a'.repeat(250) + '@b.com').error, 'invalid');
});
test('E2 empty e-mail reports empty', () => {
  assert.equal(C.validateEmail('').error, 'empty');
});

// ---------- Message (M1-M5) ----------
test('M1-M3 message limits', () => {
  assert.equal(C.validateMessage('').error, 'empty');
  assert.equal(C.validateMessage('oi').error, 'short');
  const long = C.validateMessage('x'.repeat(1501));
  assert.equal(long.error, 'long');
  assert.equal(long.length, 1501);
});
test('M4 exactly 1500 characters is accepted', () => {
  assert.equal(C.validateMessage('x'.repeat(1500)).ok, true);
});
test('M5 line breaks are kept, edges trimmed', () => {
  assert.equal(C.validateMessage('  linha um\nlinha dois  \n').value, 'linha um\nlinha dois');
});

// ---------- Flow: order, skip rules, summary, edit (P7, E1, E2, S1-S6) ----------
function walk(flow, answers) { for (const a of answers) assert.equal(flow.answer(a).ok, true, a); }

test('flow asks name, phone, e-mail, message, then the summary', () => {
  const f = C.createFlow();
  assert.equal(f.step, 'name');
  assert.equal(f.answer('Maria').step, 'phone');
  assert.equal(f.answer('87991402037').step, 'email');
  assert.equal(f.answer('maria@empresa.com.br').step, 'message');
  assert.equal(f.answer('Quero um sistema para a minha loja').step, 'summary');
  assert.deepEqual(f.summary(), {
    name: 'Maria', phone: '+55 87 99140-2037', email: 'maria@empresa.com.br', message: 'Quero um sistema para a minha loja'
  });
});

test('an invalid answer keeps the step and reports the error', () => {
  const f = C.createFlow();
  const r = f.answer('');
  assert.deepEqual([r.ok, r.error, f.step], [false, 'empty', 'name']);
});

test('E1 empty e-mail is a skip when a phone was given', () => {
  const f = C.createFlow();
  walk(f, ['Maria', '87991402037']);
  assert.equal(f.canSkip(), true);
  assert.equal(f.answer('').step, 'message');
  assert.equal(f.summary().email, '');
});

test('P7/E2 skipping the phone makes the e-mail required', () => {
  const f = C.createFlow();
  f.answer('Maria');
  assert.equal(f.canSkip(), true);                 // phone step: always skippable
  assert.equal(f.skip().step, 'email');
  assert.equal(f.canSkip(), false);                // e-mail is now required
  const r = f.answer('');
  assert.deepEqual([r.ok, r.error, f.step], [false, 'empty', 'email']);
  assert.equal(f.skip().ok, false);
  assert.equal(f.answer('maria@empresa.com.br').step, 'message');
});

test('S2/S3 editing a field returns to the summary, not to the later steps', () => {
  const f = C.createFlow();
  walk(f, ['Maria', '87991402037', 'maria@empresa.com.br', 'Quero um sistema']);
  assert.equal(f.edit().step, 'pick');
  assert.equal(f.pick('name').step, 'name');
  assert.equal(f.current(), 'Maria');              // box is pre-filled
  assert.equal(f.answer('Maria Souza').step, 'summary');
  assert.equal(f.summary().name, 'Maria Souza');
});

test('S4 an invalid edit stays on the same field', () => {
  const f = C.createFlow();
  walk(f, ['Maria', '87991402037', 'maria@empresa.com.br', 'Quero um sistema']);
  f.edit(); f.pick('email');
  const r = f.answer('maria@');
  assert.deepEqual([r.ok, r.error, f.step], [false, 'invalid', 'email']);
});

test('S5 skipping the phone while editing, with no e-mail, asks for the e-mail first', () => {
  const f = C.createFlow();
  walk(f, ['Maria', '87991402037', '', 'Quero um sistema']);
  f.edit(); f.pick('phone');
  assert.equal(f.skip().step, 'email');
  assert.equal(f.answer('maria@empresa.com.br').step, 'summary');
  assert.equal(f.summary().phone, '');
});

test('S6 emptying the e-mail while the phone was skipped is refused', () => {
  const f = C.createFlow();
  f.answer('Maria'); f.skip(); walk(f, ['maria@empresa.com.br', 'Quero um sistema']);
  f.edit(); f.pick('email');
  assert.equal(f.answer('').error, 'empty');
  assert.equal(f.step, 'email');
});

test('S5b a phone edit to a valid number clears the skipped state', () => {
  const f = C.createFlow();
  f.answer('Maria'); f.skip(); walk(f, ['maria@empresa.com.br', 'Quero um sistema']);
  f.edit(); f.pick('phone');
  assert.equal(f.answer('87991402037').step, 'summary');
  f.edit(); f.pick('email');
  assert.equal(f.canSkip(), true);                 // now the e-mail is optional again
});

// ---------- Payload and WhatsApp (X10, X11) ----------
test('X10 payload has the Web3Forms fields; e-mail only when given', () => {
  const full = { name: 'Maria', phone: '+55 87 99140-2037', email: 'maria@empresa.com.br', message: 'Quero um sistema' };
  assert.deepEqual(C.buildPayload(full, 'KEY', 'pt-BR'), {
    access_key: 'KEY', subject: 'Contato pelo site - Maria', from_name: 'Site Devboot',
    name: 'Maria', email: 'maria@empresa.com.br', whatsapp: '+55 87 99140-2037', message: 'Quero um sistema', idioma: 'pt-BR'
  });
  const noMail = C.buildPayload({ ...full, email: '' }, 'KEY', 'en');
  assert.equal('email' in noMail, false);
  const noPhone = C.buildPayload({ ...full, phone: '' }, 'KEY', 'en');
  assert.equal(noPhone.whatsapp, 'nao informado');
});

test('X11 WhatsApp fallback carries the greeting and the visitor message, cut at 600', () => {
  const url = C.waUrl('Olá! Vim pelo site.', 'x'.repeat(700));
  assert.ok(url.startsWith('https://wa.me/5587991402037?text='));
  const text = decodeURIComponent(url.split('?text=')[1]);
  assert.ok(text.startsWith('Olá! Vim pelo site.\n\n'));
  assert.equal(text.length, 'Olá! Vim pelo site.\n\n'.length + 600 + 1); // 600 + ellipsis
  assert.equal(C.waUrl('Olá!', ''), 'https://wa.me/5587991402037?text=' + encodeURIComponent('Olá!'));
});

// ---------- Sender (X1-X9) ----------
const payload = { access_key: 'KEY', name: 'Maria' };
const reply = (status, body) => () => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => (typeof body === 'string' ? Promise.reject(new Error('not json')) : Promise.resolve(body)) });

test('X1 success', async () => {
  let calls = 0;
  const s = C.createSender({ fetchImpl: (...a) => { calls++; return reply(200, { success: true })(...a); } });
  assert.deepEqual(await s.send(payload), { ok: true });
  assert.equal(calls, 1);
  assert.equal(C.ENDPOINT, 'https://api.web3forms.com/submit');
});
test('X2 quota / rejected / 5xx are "server"', async () => {
  for (const f of [reply(429, { success: false, message: 'limit' }), reply(200, { success: false }), reply(500, {})]) {
    const s = C.createSender({ fetchImpl: f });
    assert.deepEqual(await s.send(payload), { ok: false, kind: 'server' });
  }
});
test('X5 non-JSON answer is "server"', async () => {
  const s = C.createSender({ fetchImpl: reply(502, '<html>Bad gateway</html>') });
  assert.deepEqual(await s.send(payload), { ok: false, kind: 'server' });
});
test('X3 rejected fetch is "network"', async () => {
  const s = C.createSender({ fetchImpl: () => Promise.reject(new TypeError('Failed to fetch')) });
  assert.deepEqual(await s.send(payload), { ok: false, kind: 'network' });
});
test('X4 no answer in time aborts and is "network"', async () => {
  const hang = (url, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
  const s = C.createSender({ fetchImpl: hang, timeoutMs: 20 });
  assert.deepEqual(await s.send(payload), { ok: false, kind: 'network' });
});
test('X6 two activations in the same tick make one request', async () => {
  let calls = 0;
  const s = C.createSender({ fetchImpl: () => { calls++; return reply(200, { success: true })(); } });
  const [a, b] = [s.send(payload), s.send(payload)];
  assert.deepEqual(await a, { ok: true });
  assert.deepEqual(await b, { ok: true, ignored: true });
  assert.equal(calls, 1);
});
test('X7 nothing is sent after success', async () => {
  let calls = 0;
  const s = C.createSender({ fetchImpl: () => { calls++; return reply(200, { success: true })(); } });
  await s.send(payload);
  assert.deepEqual(await s.send(payload), { ok: true, ignored: true });
  assert.equal(calls, 1);
});
test('X8 retry after a failure sends exactly one new request', async () => {
  let calls = 0;
  const s = C.createSender({ fetchImpl: () => { calls++; return calls === 1 ? Promise.reject(new TypeError('x')) : reply(200, { success: true })(); } });
  assert.equal((await s.send(payload)).ok, false);
  assert.deepEqual(await s.send(payload), { ok: true });
  assert.equal(calls, 2);
});
test('X9 honeypot filled: success, no request', async () => {
  let calls = 0;
  const s = C.createSender({ fetchImpl: () => { calls++; return reply(200, { success: true })(); } });
  assert.deepEqual(await s.send(payload, { honeypot: 'http://spam' }), { ok: true, silent: true });
  assert.equal(calls, 0);
});

// ---------- G5 catalogues (the chat lines live inside each page) ----------
import { readFileSync } from 'node:fs';
function catalogue(file) {
  const html = readFileSync(new URL('../../public/' + file, import.meta.url), 'utf8');
  const m = html.match(/<script type="application\/json" id="contato-i18n">([\s\S]*?)<\/script>/);
  assert.ok(m, file + ' has the chat catalogue');
  return JSON.parse(m[1]);
}
test('G5 PT and EN chat catalogues have the same keys and no empty line', () => {
  const pt = catalogue('index.html');
  const en = catalogue('en/index.html');
  assert.deepEqual(Object.keys(pt).sort(), Object.keys(en).sort());
  for (const [k, v] of [...Object.entries(pt), ...Object.entries(en)]) assert.ok(String(v).trim().length > 0, k);
});
