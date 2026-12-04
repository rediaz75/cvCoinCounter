// Smoke test (owner: qa-tester). Serves the repo root, drives Chromium with
// Playwright and checks the rubric behaviours end to end.
//   node tests/smoke.mjs            -> run against a local server
//   BASE_URL=https://x.netlify.app node tests/smoke.mjs   -> run against the live site
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.md': 'text/plain' };

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, () => resolve(srv));
  });
}

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

const srv = process.env.BASE_URL ? null : await serve();
const base = process.env.BASE_URL || `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));
page.on('dialog', (d) => d.accept());

try {
  await page.goto(base);
  check('buttons disabled before worker ready', await page.isDisabled('#sample-btn'));
  const t0 = Date.now();
  await page.waitForFunction(() => !document.querySelector('#sample-btn').disabled, null, { timeout: 60000 });
  check('worker posts ready, controls enabled', true, `${Date.now() - t0} ms; ${await page.textContent('#cv-version')}`);
  check('OpenCV not loaded on main thread', await page.evaluate(() => typeof window.cv === 'undefined'));

  const truth = { 'sample-1': [6, 0.67], 'sample-2': [9, 0.83], 'sample-3': [4, 0.41] };
  for (const [i, name] of ['sample-1', 'sample-2', 'sample-3'].entries()) {
    const before = await page.locator('#history-list li').count();
    await page.selectOption('#sample-select', `samples/${name}.jpg`);
    await page.click('#sample-btn');
    await page.waitForFunction((n) => document.querySelectorAll('#history-list li').length === n, before + 1, { timeout: 30000 });
    const count = +(await page.textContent('#count'));
    const total = await page.textContent('#total');
    const [tc, tt] = truth[name];
    check(`${name}: count`, count === tc, `got ${count}, expected ${tc}`);
    check(`${name}: estimated total`, total === `$${tt.toFixed(2)}`, `got ${total}, true $${tt.toFixed(2)} (estimate)`);
    if (i === 0) await page.screenshot({ path: path.join(root, 'tests', 'screenshot.png') });
  }
  check('Mat counter is 0 after runs', (await page.textContent('#mats')).startsWith('0 alive'), await page.textContent('#mats'));

  // Responsiveness: hammer a slider and make sure rAF keeps running.
  const frames = await page.evaluate(async () => {
    let n = 0; let run = true;
    const loop = () => { n++; if (run) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const s = document.querySelector('#param2');
    for (let v = 10; v <= 60; v += 2) { s.value = v; s.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 30)); }
    run = false; return n;
  });
  check('UI keeps painting while sliders reprocess', frames > 20, `${frames} animation frames during ~0.8 s of slider drags`);
  await page.waitForFunction(() => document.querySelector('#busy-overlay').hidden, null, { timeout: 30000 });
  check('Mat counter still 0 after slider storm', (await page.textContent('#mats')).startsWith('0 alive'), await page.textContent('#mats'));

  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#history-list li').length > 0, null, { timeout: 10000 });
  check('history survives refresh (IndexedDB)', (await page.locator('#history-list li').count()) === 3);

  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  check('database visible as coin-counter-db', dbs.includes('coin-counter-db'), JSON.stringify(dbs));

  await page.waitForFunction(() => !document.querySelector('#reset-btn').disabled, null, { timeout: 60000 });
  await page.click('#reset-btn');
  await page.waitForFunction(() => document.querySelectorAll('#history-list li').length === 0, null, { timeout: 10000 });
  const dbsAfter = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  check('Reset app data deletes the database', !dbsAfter.includes('coin-counter-db'), JSON.stringify(dbsAfter));
  await page.reload();
  await page.waitForTimeout(500);
  check('history empty after reset + refresh', (await page.locator('#history-list li').count()) === 0);

  await page.goto(base + 'resources.html');
  check('resources page loads', (await page.locator('a[href*="opencv.org"]').count()) > 0);

  check('console clean', consoleErrors.length === 0, consoleErrors.join(' | '));
} catch (err) {
  check('test run', false, err.message);
} finally {
  await browser.close();
  srv?.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
