// Gerade ziehen, Kontrast, Texterkennung, Hilfen, Schieber, dritter Weg: node tests/neu.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = require('./server'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'neu-')); fs.mkdirSync(out, { recursive: true });
let ok = 0, bad = 0;
(async () => {
  const b = await chromium.launch(), errors = [], net = [];
  async function open(w, h) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); c.on('request', r => { if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) net.push(r.url()); });
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url); await p.evaluate(() => { const T = window.TR, f = T.render.classView; T.render.classView = (a, s) => { const o = f(a, s); if (a.id === 'stage') window.__p = { o, s, a, d: a.width / a.clientWidth }; return o; }; const bake = T.image.bake; window.__src = []; T.image.bake = (s, ...r) => { window.__src.push(s); return bake(s, ...r); }; });
    return p;
  }
  // Knöpfe unter „Mehr“ erst aufklappen
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more[hidden]').count() && await p.locator('#more ' + q).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); }, shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
  const steps = p => p.locator('#chips button').evaluateAll(x => x.map(k => k.dataset.s).join(' '));
  // Testbild: Text oder schräges Blatt mit bekannten Farbpunkten
  const picture = (p, kind) => p.evaluate(kind => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1200; c.height = 900; x.fillStyle = '#5b4331'; x.fillRect(0, 0, 1200, 900);
    if (kind === 'schief') { x.fillStyle = '#d8d8d0'; x.beginPath(); x.moveTo(300, 90); x.lineTo(1020, 180); x.lineTo(1100, 810); x.lineTo(150, 720); x.fill(); x.fillStyle = '#222'; x.font = '60px sans-serif'; x.fillText('Mia Muster', 420, 260); }
    else { x.fillStyle = kind === 'rot' ? '#f7d5d5' : '#fff'; x.fillRect(0, 0, 1200, 900); x.fillStyle = '#111'; x.font = '52px sans-serif'; ['Die Sonne scheint und der', 'Hund schläft im Garten.', 'Übung macht den Meister.'].forEach((t, i) => x.fillText(t, 80, 200 + i * 130)); }
    return c.toDataURL('image/png').split(',')[1]; }, kind).then(s => Buffer.from(s, 'base64'));
  const load = async (p, ...kinds) => { const files = []; for (const k of kinds) files.push({ name: k + '.png', mimeType: 'image/png', buffer: await picture(p, k) }); await p.setInputFiles('#file', files); await p.waitForFunction(() => document.querySelector('#edA').offsetParent || document.body.dataset.screen === 'teach'); };
  // Punkt im Bild (0..1) auf der Unterrichtsfläche in CSS-Pixeln
  const at = (p, s, u, v) => p.evaluate(([s, u, v]) => { const { o, d } = window.__p, i = o[s].image, r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (i[0] + u * i[2]) / d, r.top + (i[1] + v * i[3]) / d]; }, [s, u, v]);
  const pixel = (p, s, u, v) => p.evaluate(([s, u, v]) => { const { o, a } = window.__p, i = o[s].image; return [...a.getContext('2d').getImageData(i[0] + u * i[2], i[1] + v * i[3], 1, 1).data].slice(0, 3); }, [s, u, v]);
  const line = async (p, a, z) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + z[0]) / 2, (a[1] + z[1]) / 2, { steps: 3 }); await p.mouse.move(...z, { steps: 3 }); await p.mouse.up(); };
  const onEd = (p, s, u, v) => p.evaluate(([s, u, v]) => { const c = document.getElementById('ed' + s), r = c.getBoundingClientRect(), W = window.__w[s], k = Math.min((r.width - 32) / W[0], (r.height - 32) / W[1]); return [r.left + (r.width - W[0] * k) / 2 + u * W[0] * k, r.top + (r.height - W[1] * k) / 2 + v * W[1] * k]; }, [s, u, v]);
  const size = (p, s, w, h) => p.evaluate(([s, w, h]) => { (window.__w = window.__w || {})[s] = [w, h]; }, [s, w, h]);
  const aid = p => p.evaluate(() => window.__p.s.aid);
  const tests = {
    async 'Gerade ziehen: Ecken sitzen, Schwärzung bleibt schwarz, Rückgängig'() {
      const p = await open(1100, 800); await act(p, 'cover1'); await load(p, 'schief'); await act(p, 'photoedit'); await size(p, 'A', 1200, 900);
      await act(p, 'tool', 'redact'); await line(p, await onEd(p, 'A', 0.32, 0.2), await onEd(p, 'A', 0.7, 0.33)); await act(p, 'tool', 'warp');
      const start = [[0.08, 0.08], [0.92, 0.08], [0.08, 0.92], [0.92, 0.92]], end = [[0.25, 0.1], [0.85, 0.2], [0.125, 0.8], [0.9167, 0.9]];
      for (let i = 0; i < 4; i++) await line(p, await onEd(p, 'A', ...start[i]), await onEd(p, 'A', ...end[i]));
      await shot(p, 'w1-ecken'); await act(p, 'tool', 'crop'); await shot(p, 'w2-gerade'); await act(p, 'undo'); await act(p, 'undo'); await act(p, 'tool', 'warp'); await line(p, await onEd(p, 'A', ...start[3]), await onEd(p, 'A', ...end[3]));
      await act(p, 'toMask'); await size(p, 'A', 950, 634); await line(p, await onEd(p, 'A', 0.05, 0.6), await onEd(p, 'A', 0.5, 0.8)); await act(p, 'toTeach'); await shot(p, 'w3-unterricht');
      for (const [u, v] of [[0.03, 0.03], [0.97, 0.03], [0.03, 0.97], [0.97, 0.97]]) { const c = await pixel(p, 'A', u, v); assert.ok(c[0] > 190 && c[2] > 180, `Ecke ${u},${v}: ${c}`); }
      let dark = 0; for (const [u, v] of [[0.3, 0.14], [0.45, 0.14], [0.6, 0.14]]) if (Math.max(...await pixel(p, 'A', u, v)) < 6) dark++; assert.equal(dark, 3, 'Schwärzung');
      assert.ok(await p.evaluate(() => window.__src.every(c => c.width === 1)), 'Zwischenbilder gelöscht');
    },
    async 'Kontrast: Papier wird weiß, Schrift bleibt, an und aus'() {
      const p = await open(1100, 800); await act(p, 'cover1'); await load(p, 'schief'); await act(p, 'photoedit'); await act(p, 'tone'); assert.equal(await p.locator('[data-a=tone]:visible').getAttribute('aria-pressed'), 'true'); await shot(p, 'k1');
      await act(p, 'rotate'); await act(p, 'tone'); assert.equal(await p.locator('[data-a=tone]:visible').getAttribute('aria-pressed'), 'false'); await act(p, 'undo'); await act(p, 'undo'); await act(p, 'toMask');
      await size(p, 'A', 1200, 900); await line(p, await onEd(p, 'A', 0.5, 0.6), await onEd(p, 'A', 0.6, 0.7)); await act(p, 'toTeach'); const c = await pixel(p, 'A', 0.45, 0.55); assert.ok(Math.min(...c) > 250, 'Papier ' + c);
      assert.ok(await p.evaluate(() => window.__src.every(c => c.width === 1)));
    },
    async 'Texterkennung: Wort antippen verdeckt es, Übernahme als Lückentext'() {
      const p = await open(1100, 800); await act(p, 'cover1'); await load(p, 'text'); await act(p, 'photoedit'); await act(p, 'toMask'); await size(p, 'A', 1200, 900); await act(p, 'ocr'); await shot(p, 'o0-liest'); await p.waitForFunction(() => !document.getElementById('ocr').disabled, null, { timeout: 60000 }); await shot(p, 'o1-woerter');
      assert.ok(await p.locator('#ocrtext').isVisible()); await p.mouse.click(...await onEd(p, 'A', 0.1, 0.35)); await shot(p, 'o2-verdeckt'); await act(p, 'toTeach'); assert.equal(await steps(p), 'closed');
      const r = await p.evaluate(() => window.__p.s.masks[0].rect); assert.ok(r[0] < 0.07 && r[0] + r[2] > 0.17 && r[0] + r[2] < 0.21, 'Hund: ' + r); await shot(p, 'o3');
      await act(p, 'edit'); await act(p, 'undo').catch(() => {}); await p.mouse.click(...await onEd(p, 'A', 0.1, 0.35)); await act(p, 'remove'); await act(p, 'ocrtext'); assert.equal(await p.inputValue('#text'), 'Die Sonne scheint und der Hund schläft im Garten.\nÜbung macht den Meister.'.replace('\n', (await p.inputValue('#text')).includes('\n') ? '\n' : ' ')); await act(p, 'togaps'); assert.equal(await p.locator('#words [data-w]').count(), 13);
    },
    async 'Text aus Foto in den Lückentext, Abbruch beim Verlassen'() {
      const p = await open(393, 780); await act(p, 'cloze'); await p.fill('#text', 'Vorher.'); await p.setInputFiles('#textfile', { name: 'a.png', mimeType: 'image/png', buffer: await picture(p, 'text') }); await p.waitForFunction(() => /Meister/.test(document.getElementById('text').value), null, { timeout: 60000 }); assert.match(await p.inputValue('#text'), /^Vorher\.\n\nDie Sonne/); await shot(p, 'o4-handy');
      await p.setInputFiles('#textfile', { name: 'a.png', mimeType: 'image/png', buffer: await picture(p, 'text') }); await act(p, 'home'); await act(p, 'discard'); await p.waitForTimeout(2500); await act(p, 'cloze'); assert.equal(await p.inputValue('#text'), ''); assert.equal(await p.locator('#phototext').isDisabled(), false);
    },
    async 'Fokuslicht: außen dunkel, verschieben, Größe, Tippen deckt weiter auf'() {
      const p = await open(1100, 800); await act(p, 'math'); await act(p, 'pause'); await act(p, 'aids'); await act(p, 'aid', 'spot'); await shot(p, 'f1'); assert.ok(Math.max(...await pixel(p, 'B', 0.95, 0.1)) < 60);
      let a = await aid(p); await line(p, await at(p, 'A', a.rect[0] + a.rect[2] / 2, a.rect[1] + a.rect[3] / 2), await at(p, 'A', 0.5, 0.375)); a = await aid(p); assert.ok(Math.abs(a.rect[1] + a.rect[3] / 2 - 0.375) < 0.02, String(a.rect));
      const c = await at(p, 'A', a.rect[0] + a.rect[2], a.rect[1] + a.rect[3]); await line(p, c, [c[0] + 60, c[1] + 40]); const g = await aid(p); assert.ok(g.rect[2] > a.rect[2] + 0.05 && Math.abs(g.rect[0] - a.rect[0]) < 0.005);
      await line(p, await at(p, 'B', 0.1, 0.55), await at(p, 'B', 0.8, 0.7)); assert.equal((await aid(p)).slot, 'B'); await shot(p, 'f2'); assert.equal(await steps(p), 'closed closed closed');
      await p.mouse.click(...await at(p, 'B', 0.5, 0.625)); assert.equal(await steps(p), 'closed open closed'); await act(p, 'aid', 'spot'); assert.equal(await aid(p), null);
    },
    async 'Lupe zeigt nichts Verdecktes'() {
      const p = await open(1100, 800); await act(p, 'math'); await act(p, 'pause'); await act(p, 'aids'); await act(p, 'aid', 'lens'); await line(p, await at(p, 'A', 0.02, 0.28), await at(p, 'A', 0.45, 0.46)); await shot(p, 'l1');
      const n = await p.evaluate(() => { const { o, a } = window.__p, [x, y, w, h] = o.A.lens, d = a.getContext('2d').getImageData(x + 6, y + 6, w - 12, h - 12).data; let t = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 180 && d[i + 1] < 200) t++; return t / (d.length / 4); }); assert.ok(n > 0.6, 'Streifen in der Lupe ' + n);
      const L = await p.evaluate(() => { const { o, d } = window.__p, l = o.A.lens, r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (l[0] + l[2] / 2) / d, r.top + (l[1] + l[3] / 2) / d]; }); await p.mouse.click(...L); assert.equal(await steps(p), 'closed closed closed', 'Tipp auf die Lupe'); await act(p, 'next'); await shot(p, 'l2');
    },
    async 'Lesefenster deckt ab, Zeilen, Gelesenes zeigen'() {
      const p = await open(1100, 800); await act(p, 'math'); await act(p, 'pause'); await act(p, 'aids'); await act(p, 'aid', 'read'); await shot(p, 'r1'); const cover = '223,232,226'; assert.equal(String(await pixel(p, 'A', 0.5, 0.9)), cover); assert.equal(String(await pixel(p, 'B', 0.5, 0.4)), cover);
      await p.mouse.click(...await at(p, 'A', 0.5, 0.9)); assert.equal(await steps(p), 'closed closed closed', 'Zugedecktes nicht antippbar');
      await act(p, 'readmove', 1); assert.ok(Math.abs((await aid(p)).y - 0.2) < 1e-6); assert.equal(String(await pixel(p, 'A', 0.9, 0.05)), cover); await act(p, 'readkeep'); assert.equal(String(await pixel(p, 'A', 0.9, 0.05)), '255,255,255');
      const e = await at(p, 'A', 0.5, 0.4); await line(p, e, [e[0], e[1] + 50]); assert.ok((await aid(p)).h > 0.26); const m = await at(p, 'A', 0.5, 0.25); await line(p, m, [m[0], m[1] + 60]); assert.ok((await aid(p)).y > 0.2); await shot(p, 'r2'); for (let i = 0; i < 9; i++) await act(p, 'readmove', 1); const a = await aid(p); assert.ok(Math.abs(a.y + a.h - 1) < 1e-6);
    },
    async 'Vorher/Nachher-Schieber'() {
      const p = await open(1100, 800); await act(p, 'compare'); await load(p, 'text', 'rot'); await p.waitForFunction(() => !document.querySelector('#edB').hidden); await act(p, 'toMask'); await size(p, 'A', 1200, 900); await size(p, 'B', 1200, 900);
      await line(p, await onEd(p, 'A', 0.05, 0.7), await onEd(p, 'A', 0.3, 0.8)); await line(p, await onEd(p, 'B', 0.7, 0.7), await onEd(p, 'B', 0.9, 0.8)); await act(p, 'toTeach'); await act(p, 'pause'); await act(p, 'aids'); await act(p, 'aid', 'swipe'); await shot(p, 'v1');
      assert.equal(String(await pixel(p, 'A', 0.25, 0.95)), '255,255,255'); assert.equal(String(await pixel(p, 'A', 0.75, 0.95)), '247,213,213');
      const m = await at(p, 'A', 0.5, 0.5), z = await at(p, 'A', 0.8, 0.5); await line(p, m, z); assert.ok(Math.abs((await aid(p)).split - 0.8) < 0.01); assert.equal(String(await pixel(p, 'A', 0.75, 0.95)), '255,255,255'); await shot(p, 'v2');
      await line(p, z, m); await p.mouse.click(...await at(p, 'B', 0.8, 0.75)); assert.equal(await steps(p), 'open'); await p.mouse.move(...m); await p.mouse.wheel(0, -400); await shot(p, 'v3');
    },
    async 'Dritter Weg: vorbereiten, einblenden, speichern'() {
      const p = await open(1180, 820); await act(p, 'compare'); await load(p, 'text', 'rot'); await p.waitForFunction(() => !document.querySelector('#edB').hidden); await act(p, 'third'); await p.locator('[data-a=pick][data-s=C]').click(); await p.setInputFiles('#file', { name: 'c.png', mimeType: 'image/png', buffer: await picture(p, 'schief') }); await p.waitForFunction(() => !document.querySelector('#edC').hidden); await shot(p, 'c1'); await act(p, 'toMask');
      for (const s of ['A', 'B', 'C']) { await size(p, s, 1200, 900); await line(p, await onEd(p, s, 0.2, 0.3), await onEd(p, s, 0.6, 0.45)); } await line(p, await onEd(p, 'C', 0.2, 0.6), await onEd(p, 'C', 0.6, 0.7)); await shot(p, 'c2'); await act(p, 'toTeach');
      assert.equal(await steps(p), 'closed'); assert.equal(await p.evaluate(() => !!window.__p.s.slots.C), false, 'C bleibt der Klassenansicht fern'); await act(p, 'pause'); await act(p, 'next'); assert.equal(await steps(p), 'open'); await act(p, 'showc'); assert.equal(await steps(p), 'part closed'); await shot(p, 'c3'); await act(p, 'next'); assert.equal(await steps(p), 'open closed');
      await act(p, 'aids'); await act(p, 'aid', 'read'); await act(p, 'aid', 'spot'); await line(p, await at(p, 'C', 0.1, 0.1), await at(p, 'C', 0.5, 0.5)); assert.equal((await aid(p)).slot, 'C'); await act(p, 'showc'); assert.equal(await aid(p), null);
      await act(p, 'end'); await act(p, 'keep'); await p.fill('#keepname', 'Drei'); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); await act(p, 'end'); await act(p, 'sheet'); await shot(p, 'c4-blatt'); await act(p, 'closedlg'); await act(p, 'end'); await act(p, 'discard'); await p.waitForSelector('#lessons button'); await act(p, 'lesson'); await p.waitForSelector('#teach:visible'); assert.equal(await steps(p), 'closed'); await act(p, 'showc'); assert.equal(await steps(p), 'closed closed');
      await act(p, 'edit'); await act(p, 'toClean'); await act(p, 'third'); assert.equal(await p.locator('#edC').isVisible(), false); await act(p, 'undo'); assert.ok(await p.locator('#edC').isVisible());
    },
    async 'Handy: alles passt'() {
      const p = await open(393, 780); const fits = async n => { await shot(p, 'h-' + n); const o = await p.evaluate(() => { const v = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.closest('#start,#chips,.tools,#aidbar')).filter(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1; }).map(b => b.textContent); return [v, document.documentElement.scrollWidth <= innerWidth, document.querySelector('#stage').offsetHeight || 999]; }); assert.deepEqual(o[0], [], n); assert.ok(o[1], n); assert.ok(o[2] > 240, n + ' Bildfläche ' + o[2]); };
      await act(p, 'math'); await fits('mathe'); await act(p, 'pause'); await act(p, 'aids'); await fits('hilfen'); for (const k of ['spot', 'lens', 'read', 'swipe']) { await act(p, 'aid', k); await fits(k); } await act(p, 'aid', 'swipe'); await act(p, 'showc'); await fits('drei'); await act(p, 'full'); await fits('voll');
      await act(p, 'full'); await act(p, 'edit'); await fits('masken'); await act(p, 'toClean'); await fits('fotos'); await act(p, 'tool', 'warp'); await fits('gerade'); await act(p, 'side', 'C'); await fits('c');
    }
  };
  const only = process.argv[3];
  await Promise.all(Object.entries(tests).filter(([n]) => !only || n.includes(only)).map(async ([n, f]) => { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { bad++; console.log('FEHLER ' + n + '\n   ' + e.message.split('\n').slice(0, 7).join('\n   ')); } }));
  if (errors.length || net.length) { bad++; console.log('FEHLER ' + [...errors, ...net].join('\n')); }
  await b.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
