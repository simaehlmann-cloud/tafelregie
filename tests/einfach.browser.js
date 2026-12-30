// Einfache Ansicht und Einführung, wie sie Neulinge beim ersten Start sehen: node tests/einfach.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'einfach-')); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); let ok = 0, bad = 0;
  const vis = (p, q) => p.locator(q).first().isVisible(), act = (p, a, v) => p.locator(`[data-a=${a}]${v === undefined ? '' : `[data-v="${v}"]`}:visible`).first().click(), text = p => p.locator('#coachtext').textContent();
  const at = (p, u, v) => p.evaluate(([u, v]) => { const i = window.__l.A.image, c = document.getElementById('stage'), r = c.getBoundingClientRect(), d = c.width / r.width; return [r.left + (i[0] + u * i[2]) / d, r.top + (i[1] + v * i[3]) / d]; }, [u, v]);
  const fits = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('button')].filter(x => x.offsetParent && !x.closest('#start')).every(x => { const r = x.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
  const tests = {
    async 'Einführung zum Mitmachen'(p, n) {
      await p.screenshot({ path: `${out}/${n}-start.png` }); assert.ok(!await vis(p, '#ways')); await act(p, 'tour'); assert.match(await text(p), /^1\/4 .*Abdecken/); await p.screenshot({ path: `${out}/${n}-1.png` });
      await act(p, 'covering'); assert.match(await text(p), /^1\/4 Ziehe/); const a = await at(p, 0.2, 0.3), z = await at(p, 0.8, 0.45); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...z, { steps: 4 }); await p.mouse.up();
      assert.match(await text(p), /^2\/4/); assert.ok(await fits(p)); await act(p, 'pause'); assert.match(await text(p), /^3\/4/); await p.screenshot({ path: `${out}/${n}-3.png` }); assert.equal(await p.locator('#covering').getAttribute('aria-pressed'), 'false');
      await p.mouse.click(...await at(p, 0.5, 0.38)); assert.match(await text(p), /^4\/4/);
      await p.mouse.move(...await at(p, 0.5, 0.7)); await p.mouse.down(); await p.waitForTimeout(450); await p.mouse.up(); assert.match(await text(p), /^Mehr brauchst/); await p.screenshot({ path: `${out}/${n}-5.png` }); assert.ok(await fits(p));
      await act(p, 'tourend'); assert.ok(await vis(p, '#start')); assert.ok(!await vis(p, '#tourstart')); await p.reload(); assert.ok(!await vis(p, '#tourstart')); await act(p, 'settings'); await p.locator('#setbody [data-a=tour]').click(); assert.match(await text(p), /^1\/4/);
      await act(p, 'tourend'); assert.ok(await vis(p, '#start'));
    },
    async 'Wenige Knöpfe, alle Werkzeuge auf Wunsch, Wahl bleibt'(p, n) {
      await act(p, 'moreways'); assert.ok(await vis(p, '[data-a=compare]')); await p.screenshot({ path: `${out}/${n}-wege.png`, fullPage: true }); assert.ok(!await vis(p, '#exbox')); await act(p, 'exstart'); await act(p, 'demo'); assert.ok(!await vis(p, '#coach')); assert.ok(!await vis(p, '#aids'));
      await act(p, 'more'); assert.ok(!await vis(p, '#sheet4')); assert.ok(await vis(p, '#photoedit')); assert.ok(await vis(p, '#more [data-a=keep]')); await p.screenshot({ path: `${out}/${n}-mehr.png` });
      await act(p, 'photoedit'); assert.ok(await vis(p, '[data-a=tool][data-v=redact]')); assert.ok(!await vis(p, '[data-a=tool][data-v=warp]')); assert.ok(!await vis(p, '.tone')); await p.screenshot({ path: `${out}/${n}-schwaerzen.png` });
      await act(p, 'toolbox'); await p.locator('#tooldlg [data-a=closedlg]').click(); assert.ok(await vis(p, '[data-a=tool][data-v=warp]')); assert.ok(await vis(p, '.tone')); await p.reload(); assert.ok(await vis(p, '#ways'));
      await act(p, 'demo'); await act(p, 'aids'); await act(p, 'aid', 'spot'); await act(p, 'more'); await act(p, 'settings'); await act(p, 'tools', '1'); await act(p, 'closedlg'); assert.ok(!await vis(p, '#aidbar')); assert.equal(await p.locator('[data-a=aid][aria-pressed=true]').count(), 0);
    },
    async 'Lückentext behält sein Arbeitsblatt, Englisch passt'(p, n) {
      await act(p, 'settings'); await act(p, 'lang', 'en'); await act(p, 'closedlg'); await act(p, 'exstart'); await act(p, 'german'); await act(p, 'more'); assert.ok(await vis(p, '#sheet4')); await act(p, 'more'); await act(p, 'end'); assert.ok(await vis(p, '#sheet3')); await act(p, 'discard'); await act(p, 'tour'); assert.match(await text(p), /sample/); assert.ok(await fits(p)); await p.screenshot({ path: `${out}/${n}-en.png` });
    }
  };
  for (const [n, w, h] of [['tablet', 1100, 780], ['handy', 360, 740], ['quer', 780, 360]]) for (const [name, f] of Object.entries(tests)) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.setDefaultTimeout(8000);
    await p.goto(url); await p.evaluate(() => { const r = window.TR.render, g = r.classView; r.classView = (a, s) => { const o = g(a, s); if (a.id === 'stage') window.__l = o; return o; }; });
    try { await f(p, n); assert.deepEqual(errors, []); ok++; console.log(`ok   ${name} (${n})`); } catch (e) { bad++; console.log(`FEHLER ${name} (${n}): ${e.message}`); await p.screenshot({ path: `${out}/fehler-${n}.png` }); } await c.close();
  }
  await b.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
