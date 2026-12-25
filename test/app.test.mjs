import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';

const root = new URL('../public/', import.meta.url), base = '/shamutanti-sheet/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server, browser, url, release = null, stale = false;
const versioned = '/versioned/';
before(async () => {
  server = createServer(async (q, r) => {
    try {
      const v = q.url.startsWith(versioned) && release, f = q.url.slice((v ? versioned : base).length) || 'index.html';
      if (v && f === 'version.json') return r.end(JSON.stringify({ version: v }));
      let body = await readFile(new URL(f, root));
      if (v && /html|js$/.test(f)) body = body.toString().replace('__VERSION__', stale ? 'one' : v);
      r.writeHead(200, { 'content-type': types[extname(f)] ?? 'text/plain' }).end(body);
    } catch { r.writeHead(404).end(); }
  });
  await new Promise((ok) => server.listen(0, ok));
  url = `http://localhost:${server.address().port}${base}`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.closeAllConnections(); server?.close(); });

async function open(t) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 700 }, acceptDownloads: true }), p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, []); });
  await p.goto(url);
  return p;
}
const tap = (p, name) => p.getByRole('button', { name, exact: true }).first().click();
const hero = (p) => p.evaluate(() => { const s = JSON.parse(localStorage['shamutanti-sheet-1']); return s.chars[s.cur]; });
async function create(p, name = 'Aia', wizard = false) {
  await tap(p, 'Create a character'); await p.fill('#d-name', name);
  if (wizard) await p.check('#k2');
  await p.fill('#d-skill', '9'); await p.fill('#d-stamina', '18'); await p.fill('#d-luck', '10'); await tap(p, 'Begin');
}

describe('app', { concurrency: true }, () => {
test('meals, days, luck, Libra and undo', async (t) => {
  const p = await open(t); await create(p);
  await tap(p, 'End the day (−3 Stamina)'); assert.equal((await hero(p)).stamina, 15);
  await tap(p, 'Eat (+2 Stamina)'); assert.equal((await hero(p)).stamina, 17);
  await tap(p, 'Eat (+1 Stamina)'); assert.equal((await hero(p)).stamina, 18);
  await p.click('#undo'); assert.equal((await hero(p)).stamina, 17);
  await tap(p, 'Test your Luck'); assert.equal((await hero(p)).luck, 9);
  await tap(p, 'Call on Libra'); await tap(p, 'Restore Skill, Stamina and Luck');
  const c = await hero(p); assert.deepEqual([c.stamina, c.luck, c.libra], [18, 10, true]);
});

test('a fight, with luck on a wound', async (t) => {
  const p = await open(t); await create(p); await tap(p, 'Fight');
  await tap(p, 'Add enemy'); await p.fill('#d-n', 'Goblin'); await p.fill('#d-skill', '5'); await p.fill('#d-stamina', '6'); await tap(p, 'Add');
  await p.evaluate(() => { const r = [0.9, 0.9, 0, 0, 0, 0]; Math.random = () => r.shift() ?? 0; });
  await tap(p, 'Roll attack round'); assert.equal((await hero(p)).foes[0].stamina, 4);
  await tap(p, 'Use Luck (10)'); const c = await hero(p); assert.deepEqual([c.foes[0].stamina, c.luck], [2, 9]);
});

test('thrown dice land on the numbers they report', async (t) => {
  const p = await open(t); await create(p, 'Mage', true);
  const top = () => p.evaluate(() => [...document.querySelectorAll('#td .die')].map((d) => {
    // The face whose centre is nearest the viewer once the dice settle.
    d.style.animation = 'none'; const m = new DOMMatrix(getComputedStyle(d).transform);
    return [...d.children].map((f) => [m.multiply(new DOMMatrix(getComputedStyle(f).transform)).transformPoint({ x: 0, y: 0, z: 0 }).z, f.children.length]).sort((a, b) => b[0] - a[0])[0][1];
  }));
  await p.getByRole('button', { name: 'Throw dice' }).click();
  for (let n = 1; n <= 6; n++) {
    await p.evaluate((v) => { Math.random = () => (v - 0.5) / 6; }, n);
    await tap(p, 'Throw 3'); assert.deepEqual(await top(), [n, n, n]);
    assert.equal(await p.textContent('#tt'), `${n} + ${n} + ${n} = ${3 * n}`);
  }
  await tap(p, 'Close'); assert.equal(await p.isHidden('#toast'), true);
  assert.equal(await p.evaluate(() => document.querySelector('#scroll').scrollWidth), 360);
});

test('changing class keeps the rolled die and typed scores', async (t) => {
  const p = await open(t); await tap(p, 'Create a character');
  await p.evaluate(() => { Math.random = () => 0.5; }); await tap(p, 'Roll the dice');
  assert.equal(await p.inputValue('#d-skill'), '10'); await p.check('#k2'); assert.equal(await p.inputValue('#d-skill'), '8');
  await p.fill('#d-skill', '7'); await p.check('#k1'); assert.equal(await p.inputValue('#d-skill'), '7');
});

test('paying for spells, and returning to a reference', async (t) => {
  const p = await open(t); await create(p, 'Mage', true);
  await tap(p, 'Journal'); await p.fill('#j-ref', '178'); await tap(p, 'Save reference');
  await tap(p, 'Magic'); await tap(p, '−4'); assert.equal((await hero(p)).stamina, 14);
  await tap(p, 'Journal'); await tap(p, 'Return'); assert.equal((await hero(p)).stamina, 18);
});

test('backup restores on another device', async (t) => {
  const p = await open(t); await create(p); await tap(p, 'Journal'); await p.fill('#notes', 'key 111'); await p.fill('#j-ref', '12'); await tap(p, 'Save reference');
  await tap(p, 'Menu'); const [d] = await Promise.all([p.waitForEvent('download'), tap(p, 'Save backup')]);
  const q = await open(t); await q.setInputFiles('#file', await d.path()); await q.waitForFunction(() => document.querySelector('#nm').textContent === 'Aia');
  const c = await hero(q); assert.deepEqual([c.notes, c.trail[0].ref, c.stamina], ['key 111', '12', 18]);
  await tap(q, 'Journal'); await tap(q, 'Return'); assert.equal((await hero(q)).name, 'Aia');
});

test('a hostile backup cannot run code', async (t) => {
  const p = await open(t), x = '"><img src=x onerror=window.bad=1>';
  const evil = { id: x, name: x, kind: x, book: x, day: x, gold: x, food: x, stamina: x, stamina0: x, mod: x, log: x, foe: x, curses: [{ id: x, n: x }], items: [{ id: x, n: x, q: x }], foes: [{ id: x, n: x, skill: x, stamina: x, stamina0: x }], trail: [{ id: x, ref: x, note: x, day: x, snap: JSON.stringify({ gold: x, items: [{ id: x, n: x, q: x }] }) }] };
  await p.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'shamutanti-sheet', chars: [evil] })) });
  await p.locator('#nav').waitFor();
  for (const n of ['Fight', 'Pack', 'Journal', 'Return', 'Pack', 'Sheet', 'Menu']) await tap(p, n);
  assert.deepEqual(await p.evaluate(() => [window.bad, document.querySelectorAll('img').length]), [undefined, 0]);
});

test('updates itself, but not while in use', async (t) => {
  release = 'one'; const p = await open(t); await p.goto(url.replace(base, versioned)); await create(p);
  const version = () => p.getAttribute('meta[name=version]', 'content'), check = () => p.evaluate(() => dispatchEvent(new Event('online')));
  await p.evaluate(() => navigator.serviceWorker.ready);
  await tap(p, 'Pack'); await tap(p, 'Gold up'); await p.fill('#a-item', 'Ro');
  release = 'two'; await Promise.all([p.waitForResponse(/version\.json/), check()]); await p.waitForTimeout(300);
  assert.equal(await version(), 'one'); assert.equal(await p.inputValue('#a-item'), 'Ro');
  await p.fill('#a-item', ''); await p.evaluate(() => document.activeElement.blur()); await check();
  await p.waitForFunction(() => document.querySelector('meta[name=version]').content === 'two');
  assert.equal(await p.textContent('#tt'), 'The app was updated.');
  assert.equal(await p.locator('#nav [aria-current]').textContent(), 'Pack'); assert.equal((await hero(p)).gold, 21);
  await p.click('#undo'); assert.equal((await hero(p)).gold, 20);
  // A server that announces a version but still serves the old page must not cause a reload loop.
  let loads = 0; p.on('load', () => loads++); await tap(p, 'Sheet'); stale = true; release = 'three';
  await check(); await p.waitForTimeout(500); await tap(p, 'Close'); await check(); await p.waitForTimeout(700);
  assert.equal(loads, 1);
});

test('works offline once opened', async (t) => {
  const p = await open(t); await create(p);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.context().setOffline(true); await p.reload();
  assert.equal(await p.textContent('#nm'), 'Aia');
  assert.ok(await p.evaluate(async () => { await document.fonts.load('600 20px "Grenze Gotisch"'); return document.fonts.check('600 20px "Grenze Gotisch"'); }));
});
});
