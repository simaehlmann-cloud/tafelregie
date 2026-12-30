// Formen beim Abdecken und Markierer in der Bedienung: node tests/formen.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'formen-')); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(); let ok = 0, bad = 0;
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v === undefined ? '' : `[data-v="${v}"]`}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more ' + q).count()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); };
  const at = (p, u, v) => p.evaluate(([u, v]) => { const i = window.__l.o.A.image, c = document.getElementById('stage'), r = c.getBoundingClientRect(), d = c.width / r.width; return [r.left + (i[0] + u * i[2]) / d, r.top + (i[1] + v * i[3]) / d]; }, [u, v]);
  const pixel = (p, u, v) => p.evaluate(([u, v]) => { const i = window.__l.o.A.image; return [...document.getElementById('stage').getContext('2d').getImageData(i[0] + u * i[2], i[1] + v * i[3], 1, 1).data].slice(0, 3).join(); }, [u, v]);
  const drag = async (p, ...pts) => { const q = []; for (const k of pts) q.push(await at(p, ...k)); await p.mouse.move(...q[0]); await p.mouse.down(); for (const k of q.slice(1)) await p.mouse.move(...k, { steps: 4 }); await p.mouse.up(); };
  const scene = p => p.evaluate(() => ({ masks: window.__l.s.masks, marks: window.__l.s.strokes })), WHITE = '255,255,255', TAPE = '248,189,143';
  const photo = async p => { await act(p, 'cover1'); const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 1000; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 800); x.fillStyle = '#111'; x.font = '46px sans-serif'; ['Der Igel frisst Käfer.', 'Im Winter schläft er.', 'Sein Nest ist aus Laub.', 'Er hat 6000 Stacheln.'].forEach((t, i) => x.fillText(t, 60, 130 + i * 180)); return c.toDataURL().split(',')[1]; }), 'base64'); await p.setInputFiles('#file', { name: 'a.png', mimeType: 'image/png', buffer: png }); await p.waitForSelector('#teach:visible'); };
  const LASSO = [[0.55, 0.55], [0.9, 0.55], [0.9, 0.9], [0.75, 0.9], [0.75, 0.68], [0.56, 0.68]];
  const tests = {
    async 'Kreis und Freihand abdecken, antippen, speichern, öffnen'(p, n) {
      await photo(p); await act(p, 'covering'); await act(p, 'shape', 'round'); await drag(p, [0.1, 0.1], [0.4, 0.45]); await p.screenshot({ path: `${out}/${n}-kreis.png` });
      assert.equal(await pixel(p, 0.15, 0.27), TAPE); assert.equal(await pixel(p, 0.11, 0.115), WHITE); await act(p, 'shape', 'free'); await drag(p, ...LASSO); await p.screenshot({ path: `${out}/${n}-frei.png` });
      assert.equal(await pixel(p, 0.85, 0.85), TAPE); assert.equal(await pixel(p, 0.62, 0.86), WHITE); const m = (await scene(p)).masks; assert.deepEqual(m.map(k => k.shape), ['round', 'free']);
      await act(p, 'pause'); await p.mouse.click(...await at(p, 0.62, 0.86)); assert.equal(await pixel(p, 0.85, 0.85), TAPE, 'daneben getippt'); await p.mouse.click(...await at(p, 0.87, 0.8)); assert.notEqual(await pixel(p, 0.85, 0.85), TAPE);
      await act(p, 'keep'); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); await act(p, 'end'); await act(p, 'discard'); await act(p, 'lesson'); await p.waitForSelector('#teach:visible');
      assert.deepEqual((await scene(p)).masks.map(k => [k.shape, k.rect, k.pts]), m.map(k => [k.shape, k.rect, k.pts])); assert.equal(await pixel(p, 0.85, 0.85), TAPE);
      // Bearbeiten: Form bleibt beim Verschieben, neue Kreise gehen auch hier
      await act(p, 'edit'); const at2 = (u, v) => p.evaluate(([u, v]) => { const r = document.getElementById('edA').getBoundingClientRect(), k = Math.min((r.width - 32) / 1000, (r.height - 32) / 800); return [r.left + r.width / 2 + (u - 0.5) * 1000 * k, r.top + r.height / 2 + (v - 0.5) * 800 * k]; }, [u, v]);
      await p.mouse.move(...await at2(0.25, 0.27)); await p.mouse.down(); await p.mouse.move(...await at2(0.35, 0.27), { steps: 4 }); await p.mouse.up(); await p.mouse.click(...await at2(0.05, 0.95)); await act(p, 'shape', 'round'); await p.mouse.move(...await at2(0.1, 0.6)); await p.mouse.down(); await p.mouse.move(...await at2(0.4, 0.8), { steps: 4 }); await p.mouse.up(); await p.screenshot({ path: `${out}/${n}-bearbeiten.png` });
      await act(p, 'toTeach'); const e = (await scene(p)).masks; assert.deepEqual(e.map(k => k.shape), ['round', 'free', 'round']); assert.ok(Math.abs(e[0].rect[0] - m[0].rect[0] - 0.1) < 0.02);
      // Zuschneiden mitten durch den Kreis: weiter abgedeckt
      await act(p, 'photoedit'); const c = await at2(0, 0); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(...await at2(0.35, 0.1), { steps: 4 }); await p.mouse.up(); await act(p, 'direct'); await p.screenshot({ path: `${out}/${n}-schnitt.png` }); assert.equal(await pixel(p, 0.03, 0.2), TAPE);
    },
    async 'Markierer: Farben, Vorschau bleibt, Unterricht verschwindet'(p, n) {
      await photo(p); await act(p, 'pen'); await act(p, 'ink', 'yellow'); await drag(p, [0.05, 0.15], [0.5, 0.15]); assert.equal(await pixel(p, 0.053, 0.15), '255,229,74');
      await act(p, 'inkkind', 'area'); await act(p, 'ink', 'green'); await drag(p, [0.05, 0.32], [0.5, 0.42]); await act(p, 'inkkind', 'ring'); await act(p, 'ink', 'blue'); await drag(p, [0.04, 0.5], [0.3, 0.64]); await act(p, 'inkkind', 'arrow'); await drag(p, [0.85, 0.3], [0.6, 0.55]); await act(p, 'inkkind', 'pen'); await act(p, 'ink', 'red'); await drag(p, [0.1, 0.9], [0.3, 0.86], [0.5, 0.9]);
      await p.screenshot({ path: `${out}/${n}-marker.png` }); let k = (await scene(p)).marks; assert.deepEqual(k.map(q => [q.kind, q.color, !!q.keep]), [['marker', 'yellow', true], ['area', 'green', true], ['ring', 'blue', true], ['arrow', 'blue', true], ['pen', 'red', true]]);
      // Vorbereitete Markierung liegt unter der Abdeckung
      await act(p, 'covering'); await act(p, 'shape', 'rect'); await drag(p, [0.02, 0.28], [0.6, 0.45]); assert.equal(await pixel(p, 0.03, 0.3), TAPE); assert.equal(await pixel(p, 0.2, 0.41), TAPE);
      await act(p, 'pause'); await act(p, 'pen'); await act(p, 'inkkind', 'ring'); await drag(p, [0.6, 0.7], [0.9, 0.9]); await p.locator('#inkkinds [data-v=arrow]').click(); await p.mouse.click(...await at(p, 0.7, 0.2)); assert.equal((await scene(p)).marks.length, 6); await act(p, 'pen'); await act(p, 'next'); assert.equal(await pixel(p, 0.053, 0.4), '156,240,138'); await p.screenshot({ path: `${out}/${n}-offen.png` });
      await act(p, 'cover'); k = (await scene(p)).marks; assert.equal(k.length, 5);
      await act(p, 'keep'); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); await act(p, 'end'); await act(p, 'discard'); await act(p, 'lesson'); await p.waitForSelector('#teach:visible'); assert.deepEqual((await scene(p)).marks.map(q => [q.kind, q.pts.length]), k.map(q => [q.kind, q.pts.length]));
      await act(p, 'photoedit'); await act(p, 'rotate'); await act(p, 'direct'); await p.screenshot({ path: `${out}/${n}-gedreht.png` }); assert.equal((await scene(p)).marks.length, 5);
      await act(p, 'more'); await act(p, 'toolbox'); await p.locator('#tooldlg [data-a=closedlg]').click(); await act(p, 'end'); await act(p, 'sheet'); await p.locator('#sheetview').screenshot({ path: `${out}/${n}-blatt.png` }); await act(p, 'closedlg'); await act(p, 'pause'); await act(p, 'pen'); await act(p, 'inkclear'); assert.equal((await scene(p)).marks.length, 0);
    },
    async 'Leisten passen auf den Bildschirm'(p, n) {
      for (const l of ['de', 'en']) { await act(p, 'settings'); await p.locator(`#setbody [data-v=${l}]`).click(); await p.locator('#setdlg [data-a=closedlg]').click(); await photo(p); for (const a of ['covering', 'pen']) { await act(p, a); assert.ok(await p.evaluate(() => [...document.querySelectorAll('#teach button')].filter(x => x.offsetParent).every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && x.scrollWidth <= x.clientWidth + 2; })), l + a); } await p.screenshot({ path: `${out}/${n}-${l}.png` }); await act(p, 'end'); await act(p, 'discard'); }
      assert.doesNotMatch(await p.locator('body').textContent(), /prototyp|test ?version/i);
    }
  };
  for (const [n, w, h] of [['tablet', 1100, 780], ['handy', 360, 740], ['quer', 780, 360]]) for (const [name, f] of Object.entries(tests)) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.setDefaultTimeout(8000);
    await p.goto(url); await p.evaluate(() => { const r = window.TR.render, g = r.classView; r.classView = (a, s) => { const o = g(a, s); if (a.id === 'stage') window.__l = { o, s }; return o; }; });
    try { await f(p, n); assert.deepEqual(errors, []); ok++; console.log(`ok   ${name} (${n})`); } catch (e) { bad++; console.log(`FEHLER ${name} (${n}): ${e.message}`); await p.screenshot({ path: `${out}/fehler-${n}.png` }); } await c.close();
  }
  await b.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
