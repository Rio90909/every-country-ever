import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const root = path.resolve('dist');
const read = (f) => fs.readFileSync(path.join(root, f));
const manifest = JSON.parse(read('core-manifest.json'));
const profile = fs.mkdtempSync(path.resolve('../earthquest-profile-'));
const base = 'http://127.0.0.1:4397/atlas/';
let version = 0;
const server = createServer((req, res) => {
  const file = req.url.split('?')[0].slice('/atlas/'.length) || 'index.html';
  if (!['sw.js', 'core-manifest.json', ...manifest.assets.map((x) => x.path.slice(2))].includes(file))
    return res.writeHead(404).end();
  const type =
    manifest.assets.find((x) => x.path === './' + file)?.contentType ??
    (file === 'sw.js' ? 'text/javascript' : 'application/json');
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');
  let data = read(file);
  if (file === 'sw.js' && version) {
    data = data.toString().replace(manifest.buildId, String(version).repeat(32));
    if (version === 1) data = data.replace(/"sha256": "[a-f0-9]+"/, '"sha256": "bad"');
  }
  res.end(data);
});
const start = () => new Promise((resolve) => server.listen(4397, '127.0.0.1', resolve));
const stop = () =>
  new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
const key = 'earthquest_progress_v1';
const errors = [];
const external = [];
const pass = (t) => console.log('PASS', t);
let ctx, a, b;
const launch = async (webgl = false) => {
  ctx = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl'],
    viewport: { width: 1366, height: 768 },
  });
  ctx.setDefaultTimeout(25000);
  ctx.on('page', (p) =>
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e.message);
    }),
  );
  ctx.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin)
      external.push(r.url());
  });
  a = await ctx.newPage();
};
const button = (p, name) => p.getByRole('button', { name, exact: true });
const tab = (p, name) => button(p, name).click();
const id = (p, name) => p.getByTestId(name);

const ready = () =>
  a.waitForFunction(() =>
    document
      .querySelector('[data-testid=offline-readiness-label]')
      ?.textContent.includes('Ready offline'),
  );
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const setRaw = async (raw) => {
  await a.evaluate(([k, r]) => localStorage.setItem(k, r), [key, raw]);
  await a.reload();
  await tab(a, 'Learn');
};
const pick = async (p, name) => {
  await p.getByPlaceholder(/Search country/).fill(name);
  await p.getByText(name, { exact: true }).last().click();
  await id(p, 'place-detail-card').waitFor();
};
const quiz = async (p) => {
  await tab(p, 'Quiz');
  await tab(p, 'Start Quiz');
  await id(p, 'quiz-active').waitFor();
};
const shot = (name) => a.screenshot({ path: path.join(profile, '..', name + '.png') });
const waitSaved = async (fn) => a.waitForFunction(fn);
const upload = async (progress) => {
  await id(a, 'import-file-input').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        app: 'EarthQuest',
        schemaVersion: 1,
        appVersion: '4.0',
        exportedAt: new Date().toISOString(),
        progress,
      }),
    ),
  });
  await id(a, 'import-confirm-dialog').waitFor();
};
const accept = () => a.once('dialog', (dialog) => dialog.accept());
const cacheOp = async (op) =>
  a.evaluate(async (op) => {
    const name = (await caches.keys()).find((k) => k.startsWith('earthquest-core-'));
    const cache = await caches.open(name);
    for (const r of await cache.keys()) {
      if ((op === 'partial' && !r.url.endsWith('index.html')) || (op === 'js' && r.url.endsWith('.js')))
        await cache.delete(r);
      if (op === 'mime' && r.url.endsWith('.png'))
        await cache.put(r, new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }));
      if (op === 'hash' && r.url.endsWith('.css')) {
        const data = await (await cache.match(r)).arrayBuffer();
        new Uint8Array(data)[0] ^= 1;
        await cache.put(r, new Response(data, { headers: { 'Content-Type': 'text/css' } }));
      }
    }
  }, op);
try {
  await start();
  for (const asset of manifest.assets) {
    const r = await fetch(new URL(asset.path, base));
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), asset.contentType);
    const data = Buffer.from(await r.arrayBuffer());
    assert.equal(data.length, asset.bytes);
    assert.equal(crypto.createHash('sha256').update(data).digest('hex'), asset.sha256);
    assert.doesNotMatch(asset.path, /pack|test|prompt|aistudio|\.map$/);
    if (asset.path.endsWith('.png')) {
      assert.equal(data.toString('hex', 0, 8), '89504e470d0a1a0a');
      for (const offset of [16, 20])
        assert.equal(
          data.readUInt32BE(offset),
          asset.path.includes('apple') ? 180 : asset.path.includes('192') ? 192 : 512,
        );
    }
  }
  const app = JSON.parse(read('manifest.webmanifest'));
  assert.equal(app.display, 'standalone');
  assert.ok(
    read('index.html')
      .toString()
      .includes('name="theme-color" content="' + app.theme_color + '"'),
  );
  for (const icon of app.icons) assert.equal((await fetch(new URL(icon.src, base))).status, 200);
  pass('subpath, manifest, theme, core bytes, hashes, PNG dimensions and MIME');
  await launch();
  await a.goto(base);
  await tab(a, 'Learn');
  await ready();
  pass('online first install and verified core');
  await tab(a, 'Explore');
  b = await ctx.newPage();
  await b.goto(base);
  await Promise.all([pick(a, 'Nauru'), pick(b, 'Hungary')]);
  await Promise.all([tab(a, 'Mark Learned'), tab(b, 'Mark Learned')]);
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1)?.learnedIds.length === 2);
  assert.deepEqual((await saved(a)).learnedIds.sort(), ['hungary', 'nauru']);
  await a.reload();
  await pick(a, 'Nauru');
  await id(a, 'place-detail-card').getByText('Learned', { exact: true }).click();
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).learnedIds.length === 1);
  pass('two tabs retain Nauru and Hungary, explicit unmark');
  await Promise.all([quiz(a), quiz(b)]);
  await Promise.all(
    [a, b].map((p) =>
      p
        .locator('[data-testid^=quiz-option-]')
        .first()
        .evaluate((el) => {
          el.click();
          el.click();
        }),
    ),
  );
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).totalAnswered >= 2);
  await b.close();
  const original = await saved(a);
  assert.equal(original.totalAnswered, 2);
  pass('two concurrent quiz answers and rapid duplicate taps');
  await tab(a, 'Learn');
  await upload({ ...original, weakIds: ['japan'] });
  b = await ctx.newPage();
  await b.goto(base);
  await pick(b, 'Fiji');
  await tab(b, 'Mark Learned');
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).learnedIds.includes('fiji'));
  await id(a, 'import-confirm-btn').click();
  await a.getByText(/Progress changed/).waitFor();
  assert.ok((await saved(a)).learnedIds.includes('fiji'));
  await b.close();
  await setRaw(JSON.stringify(original));
  pass('stale preview cannot overwrite another tab');
  await upload({ ...original, weakIds: ['japan'] });
  await id(a, 'import-confirm-btn').click();
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).weakIds[0] === 'japan');
  await a.getByText('Weak (1)').click();
  await tab(a, 'Mastered');
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).weakIds.length === 0);
  accept();
  await id(a, 'undo-import-btn').click();
  await waitSaved(() => !localStorage.earthquest_import_recovery_v1);
  assert.deepEqual(await saved(a), original);
  pass('V4 preview, import, weak clear and undo');
  await quiz(a);
  await tab(a, 'Learn');
  await a.getByText('Got it', { exact: true }).first().click();
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).dailyCompletedIds.length === 1);
  await a.clock.setFixedTime(new Date(Date.now() + 86400000));
  await a.evaluate(() => window.dispatchEvent(new Event('focus')));
  await a.getByText('Daily 10 (0/10)', { exact: true }).waitFor();
  await a.getByText('Got it', { exact: true }).first().click();
  await a.waitForFunction(
    (date) => JSON.parse(localStorage.earthquest_progress_v1).dailyDate !== date,
    original.dailyDate,
  );
  const rolled = await saved(a);
  assert.equal(rolled.totalAnswered, 2);
  await tab(a, 'Quiz');
  await id(a, 'quiz-active').waitFor();
  await a.clock.setFixedTime(new Date());
  pass('foreground rollover retains quiz and lifetime counters');
  await a.close();
  a = await ctx.newPage();
  await a.goto(base);
  for (const raw of [
    '{broken',
    JSON.stringify({ learnedIds: 'oops', weakIds: ['unknown'], extra: true }),
  ]) {
    await setRaw(raw);
    await id(a, 'learn-storage-recovery-card').waitFor();
    await a.getByText('Got it', { exact: true }).first().click();
    assert.equal(await a.evaluate((k) => localStorage.getItem(k), key), raw);
  }
  pass('malformed and parseable damaged records survive Daily 10');
  const damaged = await saved(a);
  await a.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'earthquest_progress_v1') throw new DOMException('full', 'QuotaExceededError');
      set.call(this, k, v);
    };
  });
  accept();
  await id(a, 'replace-corrupted-storage-btn').click();
  await a.getByText(/Replacement unverified/).waitFor();
  assert.deepEqual(await saved(a), damaged);
  await a.reload();
  await tab(a, 'Learn');
  accept();
  await id(a, 'replace-corrupted-storage-btn').click();
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).totalAnswered === 0);
  assert.deepEqual(await a.evaluate(() => JSON.parse(localStorage.earthquest_damaged_v1)), damaged);
  pass('failed and successful Start Fresh, raw copy preserved');
  await setRaw(JSON.stringify(original));
  await a.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await a.getByText('Got it', { exact: true }).first().click();
  await a.getByText(/Storage full/).waitFor();
  assert.deepEqual(await saved(a), original);
  await a.reload();
  await tab(a, 'Learn');
  b = await ctx.newPage();
  await b.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    }),
  );
  await b.goto(base);
  await tab(b, 'Learn');
  await id(b, 'learn-storage-recovery-card').waitFor();
  await b.close();
  b = await ctx.newPage();
  await b.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await b.goto(base);
  await tab(b, 'Learn');
  await b.getByText(/Read-only storage/).waitFor();
  await b.getByText('Got it', { exact: true }).first().click();
  assert.deepEqual(await saved(b), original);
  await b.close();
  pass('quota notice, blocked storage and missing lock fallback');
  for (const op of ['mime', 'hash', 'partial']) {
    await cacheOp(op);
    if (op === 'hash') await a.evaluate(() => window.dispatchEvent(new Event('focus')));
    else await tab(a, 'Check offline files');
    await a.getByText('Offline files incomplete').waitFor();
    if (op === 'partial') await shot('incomplete');
    if (op === 'partial') {
      await ctx.setOffline(true);
      await tab(a, 'Repair offline files');
      await a.getByText('Repair required', { exact: true }).waitFor();
      await ctx.setOffline(false);
    }
    await tab(a, 'Repair offline files');
    await ready();
    assert.deepEqual(await saved(a), original);
  }
  pass('HTML masquerading as PNG, same-size CSS corruption, one-file cache and repair');
  await ctx.close();
  await stop();
  await launch(true);
  await ctx.setOffline(true);
  await a.goto(base);
  await id(a, 'earth-globe-canvas').waitFor();
  await id(a, 'globe-zoom-in').click();
  await pick(a, 'Pakistan');
  await id(a, 'start-pakistan-journey-detail').click();
  await id(a, 'pakistan-btn-pause-resume').click();
  await id(a, 'pakistan-btn-next').click();
  await shot('offline-journey');
  await id(a, 'pakistan-journey-exit').click();
  await tab(a, 'History');
  await id(a, 'history-year-display').waitFor();
  await quiz(a);
  await a.locator('[data-testid^=quiz-option-]').first().click();
  await waitSaved(() => JSON.parse(localStorage.earthquest_progress_v1).totalAnswered === 3);
  pass('cold offline persistent Chromium with server stopped, WebGL, search, cinema, history and quiz');
  const beforeRepair = await saved(a);
  await cacheOp('js');
  await (await ctx.newCDPSession(a)).send('Network.clearBrowserCache');
  await ctx.close();
  await launch();
  await ctx.setOffline(true);
  await a.goto(base);
  await button(a, 'Repair offline files').waitFor();
  await shot('boot-recovery');
  await start();
  await ctx.setOffline(false);
  await tab(a, 'Repair offline files');
  await tab(a, 'Learn');
  await ready();
  assert.deepEqual(await saved(a), beforeRepair);
  pass('second cold offline boot without JS or HTTP cache, independent repair');
  await quiz(a);
  b = await ctx.newPage();
  await b.goto(base);
  await id(b, 'explore-pakistan-featured-card').click();
  await id(b, 'pakistan-btn-pause-resume').click();
  const update = () =>
    a.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return new Promise((resolve, reject) => {
        reg.addEventListener(
          'updatefound',
          () => {
            const worker = reg.installing;
            worker.onstatechange = () => {
              if (['installed', 'redundant'].includes(worker.state)) resolve(worker.state);
            };
          },
          { once: true },
        );
        reg.update().catch(reject);
      });
    });
  version = 1;
  assert.equal(await update(), 'redundant');
  await id(a, 'quiz-active').waitFor();
  assert.ok(await a.evaluate(async () => !!(await navigator.serviceWorker.ready).active));
  assert.deepEqual(await a.evaluate(async () => await caches.keys()), [
    'earthquest-core-/atlas/-' + manifest.buildId,
  ]);
  pass('failed install leaves prior worker active');
  version = 2;
  assert.equal(await update(), 'installed');
  for (const p of [a, b]) await id(p, 'floating-update-banner').getByText('Update when ready').click();
  await id(a, 'quiz-active').waitFor();
  await id(b, 'pakistan-journey-player').waitFor();
  assert.ok(await a.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting));
  await a.close();
  assert.ok(await b.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting));
  await ctx.close();
  await launch();
  await a.goto(base);
  await tab(a, 'Learn');
  await ready();
  assert.deepEqual(
    await a.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('earthquest-core-'))),
    ['earthquest-core-/atlas/-' + '2'.repeat(32)],
  );
  assert.deepEqual(await saved(a), beforeRepair);
  pass('update queued in quiz and paused journey until both close, retained save');
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  pass('no uncaught page errors or external requests observed');
} catch (e) {
  console.error('FAIL', e);
  if (a && !a.isClosed()) console.error((await a.locator('body').innerText()).slice(0, 1200));
  process.exitCode = 1;
} finally {
  await ctx?.close();
  if (server.listening) await stop();
  fs.rmSync(profile, { recursive: true, force: true });
}
