// Headless browser checks for the home (/ and /en/). Not part of `node --test`: it needs a browser.
//
//   PW_DIR=/path/to/dir-with-node_modules/playwright-core node tests/home/browser-check.mjs <mode> [outdir]
//
// mode: chat | ui | all   (headless Chromium only; no window is ever shown)
// The Web3Forms request is intercepted and answered by this script; nothing is sent to the real service.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire((process.env.PW_DIR || process.cwd()) + '/');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(new URL('../../public', import.meta.url).pathname);
const PORT = Number(process.env.PORT || 8077);
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
const OUT = process.argv[3] || '/tmp/home-check';
mkdirSync(OUT, { recursive: true });

async function serve() {
  if (process.env.BASE) return () => {};
  const p = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/'); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  return () => p.kill();
}
const launch = () => chromium.launch({ executablePath: '/usr/bin/chromium', headless: true });
const log = (...a) => console.log(...a);
let failures = 0;
const check = async (name, fn) => { try { await fn(); log('  ok  ', name); } catch (e) { failures++; log('  FAIL', name, '\n      ', String(e.message).split('\n').slice(0, 4).join('\n       ')); } };

// ---------------------------------------------------------------------------------------------------- chat
const WEB3 = '**/api.web3forms.com/**';
async function newChatPage(browser, url, onSend, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const sent = [];
  await page.route(WEB3, async route => {
    const req = route.request();
    sent.push({ method: req.method(), url: req.url(), body: JSON.parse(req.postData() || '{}') });
    await onSend(route, sent.length);
  });
  await page.goto(BASE + url);
  await page.locator('#chat').scrollIntoViewIfNeeded();
  return { page, sent, ctx };
}
const ok = route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"message":"ok"}' });
const say = (page, text) => page.locator('#chat .chat-in:visible').fill(text).then(() => page.locator('#chat .chat-form .btn').click());
const botTexts = page => page.locator('#chat .msg--bot').allInnerTexts();
const lastBot = async page => { const t = await botTexts(page); return t[t.length - 1]; };
const act = (page, label) => page.locator('#chat .chat-acts').getByRole(/** @type {any} */ ('button'), { name: label, exact: true });

async function toSummary(page, who = ['Maria Souza', '87991402037', 'maria@empresa.com.br', 'Quero um sistema para a minha loja']) {
  for (const a of who) await say(page, a);
}

async function chatChecks(browser) {
  log('chat · PT');
  await check('G1 privacy line first, then the first question; no focus stolen', async () => {
    const { page, ctx } = await newChatPage(browser, '/', ok);
    const lines = await page.locator('#chat .msg').allInnerTexts();
    assert.equal(lines[0], 'Usamos seus dados só para responder ao seu contato.');
    assert.equal(lines[1], 'Oi! Como podemos te chamar?');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.tagName), 'BODY');
    assert.equal(await page.locator('#chat a[href*="privacidade"]').count(), 0);
    await ctx.close();
  });

  await check('happy path: one request, exact payload, success line, nothing stored', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', ok);
    await toSummary(page);
    const sum = await lastBot(page);
    for (const w of ['Maria Souza', '+55 87 99140-2037', 'maria@empresa.com.br', 'Quero um sistema para a minha loja']) assert.ok(sum.includes(w), w);
    await page.locator('#chat .chat-acts .chip--go').dblclick();      // double tap
    await page.getByText('Recebemos seu contato.').waitFor();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, 'https://api.web3forms.com/submit');
    assert.deepEqual(sent[0].body, {
      access_key: '2672bcd1-5b42-45ef-9fad-99537be95535', subject: 'Contato pelo site - Maria Souza', from_name: 'Site Devboot',
      name: 'Maria Souza', email: 'maria@empresa.com.br', whatsapp: '+55 87 99140-2037', message: 'Quero um sistema para a minha loja', idioma: 'pt-BR'
    });
    assert.equal(await page.locator('#chat .chat-form').isVisible(), false);
    const store = await page.evaluate(() => ({ l: Object.keys(localStorage), s: Object.keys(sessionStorage), c: document.cookie }));
    assert.deepEqual(store, { l: [], s: [], c: '' });
    await ctx.close();
  });

  await check('validation: empty, short, invalid phone, invalid e-mail, long message keep the step and the text', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', ok);
    await say(page, '   ');            assert.equal(await lastBot(page), 'Preciso de um nome para saber com quem falar.');
    await say(page, 'A');              assert.equal(await lastBot(page), 'Esse nome ficou curto demais. Pode escrever de novo?');
    await say(page, 'Maria');          assert.match(await lastBot(page), /^Prazer, Maria\./);
    await say(page, '12345');          assert.match(await lastBot(page), /^Não reconheci esse telefone/);
    await say(page, '(87) 99140-2037');
    assert.equal(await lastBot(page), 'Quer deixar também um e-mail? É opcional.');
    await say(page, 'maria@');         assert.equal(await lastBot(page), 'Esse e-mail não parece certo. Confira e escreva de novo.');
    await act(page, 'Pular').click();
    await say(page, '');               assert.equal(await lastBot(page), 'Escreva uma mensagem para a equipe saber o que você precisa.');
    const long = 'x'.repeat(1501);
    await page.locator('#chat-area').fill(long); await page.locator('#chat .chat-form .btn').click();
    assert.equal(await lastBot(page), 'Sua mensagem tem 1501 caracteres e o limite é 1500. Encurte e envie de novo.');
    assert.equal(await page.locator('#chat-area').inputValue(), long);             // M3: text kept
    assert.equal(await page.locator('#chat .chat-count').getAttribute('data-over'), 'true');
    assert.equal(sent.length, 0);
    await ctx.close();
  });

  await check('P7/E2 skipping the phone makes the e-mail required (no "Pular")', async () => {
    const { page, ctx } = await newChatPage(browser, '/', ok);
    await say(page, 'Maria');
    await act(page, 'Prefiro só e-mail').click();
    assert.equal(await lastBot(page), 'Sem telefone, preciso do seu e-mail para responder. Qual é ele?');
    assert.equal(await act(page, 'Pular').count(), 0);
    await say(page, '');               assert.equal(await lastBot(page), 'Sem telefone, preciso do seu e-mail para responder.');
    await ctx.close();
  });

  await check('S2-S3 edit one field from the summary, back to the summary', async () => {
    const { page, ctx } = await newChatPage(browser, '/', ok);
    await toSummary(page);
    await act(page, 'Editar').click();
    await act(page, 'Nome').click();
    assert.equal(await page.locator('#chat .chat-in:visible').inputValue(), 'Maria Souza');   // pre-filled
    await say(page, 'Maria S. Souza');
    const sum = await lastBot(page);
    assert.ok(sum.startsWith('Confira antes de enviar:') && sum.includes('Maria S. Souza'));
    assert.equal(await act(page, 'Enviar').count(), 1);
    await ctx.close();
  });

  await check('X2/X8 server error (quota): data kept, retry + WhatsApp offered, retry succeeds with one request', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', (route, n) =>
      n === 1 ? route.fulfill({ status: 429, contentType: 'application/json', body: '{"success":false,"message":"limit"}' }) : ok(route));
    await toSummary(page);
    await act(page, 'Enviar').click();
    await page.getByText('O envio não passou agora. Seus dados continuam aqui.').waitFor();
    const wa = page.locator('#chat .chat-acts a');
    assert.equal(await wa.getAttribute('target'), '_blank');
    assert.match(await wa.getAttribute('rel'), /noopener/);
    const href = await wa.getAttribute('href');
    assert.ok(href.startsWith('https://wa.me/5587991402037?text='));
    assert.ok(decodeURIComponent(href).includes('Quero um sistema para a minha loja'));
    await act(page, 'Tentar de novo').click();
    await page.getByText('Recebemos seu contato.').waitFor();
    assert.equal(sent.length, 2);
    await ctx.close();
  });

  await check('X3 network down: error with WhatsApp fallback, data kept', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', route => route.abort('internetdisconnected'));
    await toSummary(page);
    await act(page, 'Enviar').click();
    await page.getByText(/sem conexão/).waitFor();
    assert.equal(await page.locator('#chat .chat-acts a[href^="https://wa.me/5587991402037"]').count(), 1);
    assert.equal(sent.length, 1);
    await ctx.close();
  });

  await check('X4 no answer: aborted after ~15 s, same error', async () => {
    const { page, ctx } = await newChatPage(browser, '/', () => new Promise(() => {}));
    await toSummary(page);
    const t0 = Date.now();
    await act(page, 'Enviar').click();
    await page.getByText(/sem conexão, ou o envio demorou/).waitFor({ timeout: 20000 });
    const dt = Date.now() - t0;
    assert.ok(dt >= 14500 && dt < 18000, 'took ' + dt);
    await ctx.close();
  });

  await check('X9 honeypot filled: success shown, 0 requests', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', ok);
    await toSummary(page);
    await page.evaluate(() => { document.querySelector('#chat .hp').value = 'http://spam.example'; });
    await act(page, 'Enviar').click();
    await page.getByText('Recebemos seu contato.').waitFor();
    assert.equal(sent.length, 0);
    await ctx.close();
  });

  await check('no e-mail given: payload has no "email" key', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/', ok);
    await say(page, 'Maria'); await say(page, '87991402037'); await act(page, 'Pular').click(); await say(page, 'Quero um orçamento de câmeras');
    await act(page, 'Enviar').click();
    await page.getByText('Recebemos seu contato.').waitFor();
    assert.equal('email' in sent[0].body, false);
    await ctx.close();
  });

  await check('G3 keyboard: Enter answers, Tab reaches chips and the button, every control >= 44px', async () => {
    const { page, ctx } = await newChatPage(browser, '/', ok);
    await page.locator('#chat-in').focus();
    await page.keyboard.type('Maria'); await page.keyboard.press('Enter');
    assert.match(await lastBot(page), /^Prazer, Maria/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'chat-in');   // focus stays in the box
    const small = await page.evaluate(() => [...document.querySelectorAll('#chat button:not([hidden]), #chat .chip, #chat input.chat-in:not([hidden])')]
      .filter(e => e.offsetParent && !e.classList.contains('hp')).map(e => [e.className || e.tagName, Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44));
    assert.deepEqual(small, []);
    const fs = await page.evaluate(() => getComputedStyle(document.querySelector('#chat-in')).fontSize);
    assert.equal(fs, '16px');
    await ctx.close();
  });

  log('chat · EN');
  await check('/en/: every line in English, payload idioma=en', async () => {
    const { page, sent, ctx } = await newChatPage(browser, '/en/', ok);
    const lines = await page.locator('#chat .msg').allInnerTexts();
    assert.equal(lines[0], 'We use your details only to reply to your message.');
    assert.equal(lines[1], 'Hi! What should we call you?');
    await toSummary(page, ['Maria Souza', '+1 202 555 0100', 'maria@empresa.com.br', 'We need a system for our shop']);
    assert.ok((await lastBot(page)).startsWith('Check before sending:'));
    await act(page, 'Send').click();
    await page.getByText(/We received your message/).waitFor();
    assert.equal(sent[0].body.idioma, 'en');
    assert.equal(sent[0].body.whatsapp, '+12025550100');
    await ctx.close();
  });
}


// ---------------------------------------------------------------------------------------------------- ui
async function uiChecks(browser) {
  log('ui · panel, controls, layout');
  await check('panel: opens under the header button, X / Esc / outside tap close it and return focus; no colour option', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE + '/');
    const btn = page.locator('.dial-btn'), panel = page.locator('#dial-panel');
    assert.equal(await panel.isVisible(), false);
    await btn.click();
    assert.equal(await btn.getAttribute('aria-expanded'), 'true');
    assert.equal(await panel.isVisible(), true);
    assert.equal(await page.locator('#dial-panel [data-set="cor"], #dial-panel .sw').count(), 0);
    const x = page.locator('.dial-x'); const box = await x.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
    assert.equal(await x.getAttribute('aria-label'), 'Fechar');
    await x.click();
    assert.equal(await panel.isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'dial-btn');
    await btn.click(); await page.keyboard.press('Escape');
    assert.equal(await panel.isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.className), 'dial-btn');
    await btn.click(); await page.mouse.click(40, 700);
    assert.equal(await panel.isVisible(), false);
    // header controls share one height
    const hs = await page.evaluate(() => ['.dial-btn', '.menu-btn'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().height)));
    assert.deepEqual(hs, [44, 44]);
    await ctx.close();
  });

  await check('settings button: an SVG gear (no "Aa" text), name from .sr, 44px tap target, PT and EN', async () => {
    for (const [url, name] of [['/', 'Ajustes'], ['/en/', 'Settings']]) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      await page.goto(BASE + url);
      const d = await page.evaluate(() => { const b = document.querySelector('.dial-btn'); const s = b.querySelector('svg'); const r = b.getBoundingClientRect();
        return { svg: !!s, hidden: s && s.getAttribute('aria-hidden'), focusable: s && s.getAttribute('focusable'), text: b.textContent.trim(), sr: b.querySelector('.sr').textContent, w: Math.round(r.width), h: Math.round(r.height) }; });
      assert.equal(d.svg, true, 'no <svg> in .dial-btn');
      assert.equal(d.hidden, 'true'); assert.equal(d.focusable, 'false');
      assert.equal(d.text, name, 'visible text must be only the sr label, got: ' + d.text);
      assert.equal(d.sr, name);
      assert.ok(d.w >= 44 && d.h >= 44, JSON.stringify(d));
      await ctx.close();
    }
  });

  await check('panel: theme and motion work and persist only their own keys; language links go / <-> /en/', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(BASE + '/');
    await page.locator('.dial-btn').click();
    await page.getByRole('button', { name: 'Escuro', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.getByRole('button', { name: 'Menos', exact: true }).click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'menos');
    assert.deepEqual(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage))), { 'devboot-tema': 'escuro', 'devboot-movimento': 'menos' });
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'menos');
    await page.locator('.dial-btn').click();
    assert.equal(await page.locator('#dial-panel a[hreflang="en"]').getAttribute('href'), '/en/');
    await page.locator('#dial-panel a[hreflang="en"]').click();
    await page.waitForURL('**/en/');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await page.locator('.dial-btn').click();
    assert.equal(await page.locator('.dial-x').getAttribute('aria-label'), 'Close');
    assert.equal(await page.locator('#dial-panel a[hreflang="pt-BR"]').getAttribute('href'), '/');
    await ctx.close();
  });

  for (const url of ['/', '/en/']) {
    for (const [w, h] of [[320, 640], [390, 844], [768, 1024], [1440, 900]]) {
      await check(`layout ${url} at ${w}: no horizontal scroll, header/footer links >= 44px, no red CSS left`, async () => {
        const ctx = await browser.newContext({ viewport: { width: w, height: h } });
        const page = await ctx.newPage();
        await page.goto(BASE + url);
        await page.waitForTimeout(300);
        const r = await page.evaluate(() => ({
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          small: [...document.querySelectorAll('.bar a, .bar button, .foot a, .doors a, .chip, .chat-form .btn, .btn')]
            .filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.textContent.trim().slice(0, 20)),
          cor: document.documentElement.hasAttribute('data-cor'),
          proto: !!document.querySelector('.proto, .toast')
        }));
        assert.ok(r.over <= 0, 'overflow ' + r.over);
        assert.deepEqual(r.small, []);
        assert.equal(r.cor || r.proto, false);
        await ctx.close();
      });
    }
  }

  await check('copy: no "Prévia"/"Preview" text, no noindex, canonical + hreflang right, Segurança -> /loja/, WhatsApp opens wa.me in a new tab', async () => {
    for (const [url, can, text] of [['/', 'https://www.devboot.com.br/', /pr[ée]via/i], ['/en/', 'https://www.devboot.com.br/en/', /preview|prévia/i]]) {
      const ctx = await browser.newContext(); const page = await ctx.newPage();
      await page.goto(BASE + url);
      const html = await page.content();
      const visible = await page.evaluate(() => document.body.innerText);
      assert.equal(text.test(visible), false, 'visible text mentions the preview');
      assert.equal(/noindex/i.test(html), false);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), can);
      assert.deepEqual(await page.locator('link[rel=alternate]').evaluateAll(l => l.map(e => e.hreflang + ' ' + e.href)),
        ['pt-BR https://www.devboot.com.br/', 'en https://www.devboot.com.br/en/', 'x-default https://www.devboot.com.br/']);
      assert.equal(await page.locator('a[href="/seguranca/"]').count(), 0);
      assert.ok(await page.locator('a[href="/loja/"]').count() >= 5);
      const wa = await page.locator('a[href^="https://wa.me/5587991402037?text="]').evaluateAll(l => l.map(e => [e.target, e.rel]));
      assert.ok(wa.length >= 7 && wa.every(([t, r]) => t === '_blank' && /noopener/.test(r)), JSON.stringify(wa));
      assert.equal(await page.locator('[data-wa]').count(), 0);
      await ctx.close();
    }
  });

  await check('keyboard: Tab walks the page in reading order and reaches the chat; focus is always visible', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/');
    const seen = [];
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      const d = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null;
        const cs = getComputedStyle(e); return { t: (e.getAttribute('aria-label') || e.textContent || e.id || e.tagName).trim().slice(0, 28), ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 || cs.boxShadow !== 'none' }; });
      if (d) seen.push(d);
    }
    const names = seen.map(x => x.t);
    for (const must of ['Pular para o conteúdo', 'Produtos', 'Ajustes', 'Menu', 'Conhecer os produtos', 'Seu nome', 'Continuar', 'Devboot One']) assert.ok(names.some(n => n.includes(must)), 'Tab never reached: ' + must + ' in ' + names.join(' | '));
    const noRing = seen.filter(x => !x.ring).map(x => x.t);
    assert.deepEqual(noRing, [], 'no focus ring on: ' + noRing.join(', '));
    await ctx.close();
  });

  for (const width of [320, 390, 768, 1440]) {
    await check(`products at ${width}: solutions and cases without JS, cash flow and footer fit`, async () => {
      const ctx = await browser.newContext({
        viewport: { width, height: 880 }, javaScriptEnabled: false, reducedMotion: 'reduce',
        colorScheme: width === 320 || width === 1440 ? 'light' : 'dark'
      });
      try {
        const page = await ctx.newPage();
        await page.goto(BASE + '/devbootone/');
        for (const link of await page.locator('.index a').all()) {
          const target = await link.getAttribute('href');
          await link.click();
          await page.locator(target).waitFor({ state: 'visible', timeout: 2000 });
        }
        for (const option of ['pub', 'priv']) {
          await page.locator(`label[for="${option}"]`).click();
          assert.equal(await page.locator('.example:visible').count(), 1);
          assert.ok(await page.locator('.example.' + option).isVisible());
        }
        await page.locator('a[href="/caixaclaro/"]').click();
        await page.locator('#exemplo').waitFor();
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.locator('.win, .win-b, .tile, .tbl').evaluateAll(els =>
          els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className));
        assert.deepEqual(overflow, [], 'Cash flow content overflows ' + overflow.join(', '));
        for (const product of ['devbootone', 'caixaclaro']) {
          await page.goto(BASE + '/' + product + '/');
          const mark = page.getByRole('contentinfo').getByRole('img', { name: 'Devboot', exact: true });
          assert.equal(await mark.count(), 1, 'One Devboot wordmark is visible in the footer');
          await mark.scrollIntoViewIfNeeded();
          const image = await mark.evaluate(async el => {
            await el.decode();
            return { path: new URL(el.src).pathname, width: el.getBoundingClientRect().width };
          });
          const light = product === 'caixaclaro' && (width === 320 || width === 1440);
          assert.equal(image.path, light ? '/img/devboot-wordmark-dark.svg' : '/img/devboot-wordmark.svg');
          assert.ok(image.width >= width - Math.max(32, width * .08) - 1 && image.width <= width,
            'The footer wordmark spans the same width as on the home page');
        }
      } finally {
        await ctx.close();
      }
    });
  }
}

// ---------------------------------------------------------------------------------------------------- main
const mode = process.argv[2] || 'all';
const stop = await serve();
const browser = await launch();
try {
  if (mode === 'chat' || mode === 'all') await chatChecks(browser);
  if (mode === 'ui' || mode === 'all') await uiChecks(browser);
} finally {
  await browser.close(); stop();
}
log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
