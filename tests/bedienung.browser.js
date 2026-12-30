// Bedientest im Browser, ohne Server: node tests/bedienung.browser.js [Ordner für Bildschirmfotos]
const { chromium } = require('playwright');
const path = require('path'), assert = require('node:assert/strict');
const url = require('./server'), shots = process.argv[2];
let ok = 0, bad = 0;
async function check(name, fn) { try { await fn(); ok++; console.log('ok   ' + name); } catch (e) { bad++; console.log('FEHLER ' + name + '\n   ' + e.message.split('\n').slice(0, 6).join('\n   ')); } }

(async () => {
  const browser = await chromium.launch();
  const errors = [], net = [];
  async function open(w, h, touch, scheme) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, locale: 'de-DE', colorScheme: scheme || 'light' });
    const p = await ctx.newPage();
    ctx.on('page', q => q.on('pageerror', e => errors.push('Klasse: ' + e.message)));
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    ctx.on('request', r => { if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) net.push(r.url()); });
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url); await p.waitForTimeout(150); return p;
  }
  const shot = (p, n) => shots && p.screenshot({ path: path.join(shots, n + '.png') });
  const lang = async p => { await act(p, 'settings'); await p.locator('#setbody [data-a=lang][aria-pressed=false]').click(); await p.locator('#setdlg [data-a=closedlg]').click(); };
  // Knöpfe unter „Mehr“ erst aufklappen
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more[hidden]').count() && await p.locator('#more ' + q).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); };
  const drag = async (p, sel, r) => { // r relativ zum Bild; Bildlage wie im Editor
    const pts = await p.evaluate(([sel, r]) => {
      const c = document.querySelector(sel), b = c.getBoundingClientRect(), dim = window.__dim(sel);
      const k = Math.min((b.width - 32) / dim[0], (b.height - 32) / dim[1]), w = dim[0] * k, h = dim[1] * k;
      const x = b.left + (b.width - w) / 2, y = b.top + (b.height - h) / 2;
      return [x + r[0] * w, y + r[1] * h, x + (r[0] + r[2]) * w, y + (r[1] + r[3]) * h];
    }, [sel, r]);
    await p.mouse.move(pts[0], pts[1]); await p.mouse.down(); await p.mouse.move((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2); await p.mouse.move(pts[2], pts[3]); await p.mouse.up();
  };
  // Beobachter: merkt sich Bildgrößen und alle an die Klassenansicht übergebenen Szenen
  const spy = p => p.evaluate(() => {
    const L = window.TR.lesson; window.__scenes = [];
    const cv = window.TR.render.classView; // app.js benutzt R.classView über das Objekt
    window.TR.render.classView = (c, s) => { const r = cv(c, s); window.__last = { c, s, panels: r }; return r; };
    const bake = window.TR.image.bake; window.__baked = [];
    window.TR.image.bake = (...a) => { const c = bake(...a); window.__baked.push(c); return c; };
    const orig = CanvasRenderingContext2D.prototype.drawImage; window.__src = {};
    CanvasRenderingContext2D.prototype.drawImage = function (i, ...a) { if (/^ed/.test(this.canvas.id)) window.__src['#' + this.canvas.id] = [i.width, i.height]; return orig.call(this, i, ...a); };
    window.__dim = s => window.__src[s];
  });
  const steps = p => p.locator('#chips button').evaluateAll(b => b.map(x => x.dataset.s).join(' '));

  const p = await open(1180, 820);
  await spy(p); await shot(p, '1-start');
  await check('Matheszene: Reihenfolge, Zurück, Neu verdecken, Tastatur', async () => {
    await act(p, 'math'); await shot(p, '2-mathe-vorschau');
    assert.equal(await steps(p), 'closed closed closed');
    await act(p, 'pause'); await act(p, 'next');
    assert.equal(await steps(p), 'open closed closed'); await shot(p, '3-mathe-schritt1');
    await p.keyboard.press('PageDown'); assert.equal(await steps(p), 'open open closed');
    await act(p, 'back'); assert.equal(await steps(p), 'open closed closed');
    await act(p, 'cover'); assert.equal(await steps(p), 'closed closed closed');
    assert.ok(await p.locator('#back').isDisabled());
  });
  await check('Alles aufdecken braucht zwei Tipps', async () => {
    await act(p, 'all'); assert.equal(await steps(p), 'closed closed closed');
    await act(p, 'all'); assert.equal(await steps(p), 'open open open'); await shot(p, '4-mathe-alles');
    await act(p, 'cover');
  });
  const maskPoint = (n, slot) => p.evaluate(([n, slot]) => {
    const { s, panels } = window.__last, m = s.masks.find(k => k.step === n && k.slot === slot), i = panels[slot].image;
    const c = document.getElementById('stage'), b = c.getBoundingClientRect(), d = c.width / b.width;
    return [b.left + (i[0] + (m.rect[0] + m.rect[2] / 2) * i[2]) / d, b.top + (i[1] + (m.rect[1] + m.rect[3] / 2) * i[3]) / d];
  }, [n, slot]);
  await check('Tipp öffnet die Gruppe, versetzt nur die Fläche', async () => {
    await p.mouse.click(...await maskPoint(2, 'B')); assert.equal(await steps(p), 'closed open closed');
    await act(p, 'next'); assert.equal(await steps(p), 'open open closed');
    await act(p, 'cover'); await act(p, 'mode', 1);
    await p.mouse.click(...await maskPoint(2, 'B')); assert.equal(await steps(p), 'closed part closed');
    await act(p, 'cover'); await act(p, 'next'); assert.equal(await steps(p), 'part closed closed'); await act(p, 'cover'); await act(p, 'mode', 0);
  });
  await check('Pause zeigt neutrale Fläche und sperrt das Aufdecken', async () => {
    await act(p, 'pause');
    const px = await p.evaluate(() => [...document.getElementById('stage').getContext('2d').getImageData(20, 20, 1, 1).data]);
    assert.equal('#' + px.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''), await p.evaluate(() => window.TR.theme.now.brand));
    await p.keyboard.press('ArrowRight'); assert.equal(await steps(p), 'closed closed closed');
    await act(p, 'pause');
  });
  await check('Zoom mit zwei Fingern öffnet keine Maske', async () => {
    const q = await open(1180, 820, true); await spy(q); await act(q, 'math');
    const cdp = await q.context().newCDPSession(q), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await send('touchStart', [[300, 330]]); await send('touchStart', [[300, 330], [340, 360]]);
    for (let i = 1; i < 8; i++) await send('touchMove', [[300 - 12 * i, 330 - 8 * i], [340 + 12 * i, 360 + 8 * i]]);
    await send('touchEnd', [[216, 274]]); await send('touchEnd', []);
    assert.equal(await steps(q), 'closed closed closed');
    assert.ok(await q.evaluate(() => window.__last.s.view.scale) > 1.5); await shot(q, '5-zoom');
    await q.context().close();
  });
  await check('Sprachwechsel behält Aufdeckzustand', async () => {
    await act(p, 'next'); await lang(p); assert.equal(await steps(p), 'open closed closed');
    assert.equal((await p.locator('#next').textContent()), 'Next step'); await lang(p);
  });

  // Eigener Ablauf mit erfundenen Heftfotos
  await act(p, 'end'); await act(p, 'discard');
  await check('Fotos: zuschneiden, schwärzen, bereinigen', async () => {
    await act(p, 'photos'); await p.waitForFunction(() => window.__dim('#edB')); await p.waitForTimeout(100);
    await drag(p, '#edA', [0.08, 0.1, 0.84, 0.82]); await drag(p, '#edB', [0.08, 0.06, 0.84, 0.86]);
    await act(p, 'tool', 'redact');
    await drag(p, '#edA', [0.6, 0.11, 0.34, 0.12]); await drag(p, '#edB', [0.52, 0.08, 0.4, 0.1]); await shot(p, '6-schwaerzen');
    await act(p, 'toMask');
    const r = await p.evaluate(() => window.__baked.map(c => { // Mitte der Schwärzung im neuen Bild
      const [u, v] = c === window.__baked[0] ? [(0.77 - 0.08) / 0.84, (0.17 - 0.1) / 0.82] : [(0.72 - 0.08) / 0.84, (0.13 - 0.06) / 0.86];
      const w = Math.round(c.width * 0.28), h = Math.round(c.height * 0.09), d = c.getContext('2d').getImageData(u * c.width - w / 2, v * c.height - h / 2, w, h).data;
      let max = 0; for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i], d[i + 1], d[i + 2]); return [c.width, c.height, max];
    }));
    assert.deepEqual(r.map(k => k[2]), [0, 0]); assert.ok(r[0][0] < 1200 && r[0][0] > 900, r[0]);
    assert.ok(await p.locator('[data-a=undo]:visible').isDisabled(), 'Schwärzung darf nicht rückgängig sein');
  });
  await check('Masken ziehen, automatisch gekoppelt, umsortieren', async () => {
    for (const y of [0.29, 0.44, 0.59]) await drag(p, '#edA', [0.02, y, 0.7, 0.13]);
    for (const y of [0.3, 0.44]) await drag(p, '#edB', [0.02, y, 0.7, 0.11]);
    assert.match(await p.locator('#hint').textContent(), /Nur in A: Schritt 3/);
    await drag(p, '#edB', [0.02, 0.58, 0.9, 0.12]);
    assert.match(await p.locator('#hint').textContent(), /3 Schritte, alle gekoppelt/); await shot(p, '7-masken');
    
    const box = await p.locator('#edB').boundingBox(), dim = await p.evaluate(() => window.__dim('#edB')), k = Math.min((box.width - 32) / dim[0], (box.height - 32) / dim[1]);
    await p.mouse.click(box.x + box.width / 2 - dim[0] * k * 0.2, box.y + box.height / 2 - dim[1] * k * 0.15); // erste Maske in B antippen
    await shot(p, '7b-ausgewaehlt'); await act(p, 'later'); await act(p, 'earlier');
  });
  await check('Verdeckte Stellen sind im Klassenbild vollständig übermalt', async () => {
    await p.fill('#question', 'Wer rechnet geschickter?'); await act(p, 'toTeach'); await shot(p, '8-heft-vorschau');
    // Gleiche Ansicht mit rot gefüllten Lösungen: Es darf kein roter Punkt durchkommen.
    const red = await p.evaluate(() => {
      const { s } = window.__last, slots = {}, c = document.createElement('canvas'); let hits = 0;
      for (const k in s.slots) { const o = s.slots[k].image, i = document.createElement('canvas'); i.width = o.width; i.height = o.height; const x = i.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, i.width, i.height); x.fillStyle = '#f00'; s.masks.filter(m => m.slot === k).forEach(m => x.fillRect(m.rect[0] * i.width, m.rect[1] * i.height, m.rect[2] * i.width, m.rect[3] * i.height)); slots[k] = { image: i, title: '' }; }
      for (const [w, h] of [[1920, 1080], [1023, 767], [390, 611]]) for (const view of [s.view, { scale: 1.37, cx: 0.41, cy: 0.52 }, { scale: 3.3, cx: 0.3, cy: 0.6 }]) {
        c.width = w; c.height = h; window.TR.render.classView(c, { ...s, slots, view });
        const d = c.getContext('2d').getImageData(0, 0, w, h).data;
        for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 1] + 80 && d[i + 1] < 170) hits++;
      } return hits;
    });
    assert.equal(red, 0);
    await act(p, 'pause'); await act(p, 'next'); assert.equal(await steps(p), 'open closed closed'); await shot(p, '9-heft-schritt1');
  });
  await check('Getrennte Ausgabe: Prüfzahl, neutral bis Freigabe, Pause, Trennung', async () => {
    // Erster Zufallswert legt die Prüfzahl fest: 10 + 0,5 · 90 = 55
    const fix = () => p.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.5; }; });
    const connect = async () => { await fix(); const [q] = await Promise.all([p.context().waitForEvent('page'), act(p, 'outtry')]); await p.waitForSelector('.nums'); await q.waitForSelector('#c:visible'); return q; };
    await act(p, 'output'); let e = await connect(); await shot(e, '10-pruefzahl'); await shot(p, '11-pruefdialog');
    await p.locator('.nums button').filter({ hasNotText: '55' }).first().click();
    assert.equal(await p.evaluate(() => window.TR.output.status), 'none', 'falsche Zahl trennt');
    e = await connect(); await act(p, 'outcode', 55);
    assert.equal(await p.evaluate(() => window.TR.output.status), 'confirmed'); await act(p, 'closedlg');
    const px2 = () => e.evaluate(() => { const k = document.getElementById('c'); return k.hidden ? 'neutral' : [...k.getContext('2d').getImageData(5, 5, 1, 1).data].slice(0, 3).join(); });
    await e.waitForTimeout(300); assert.equal(await px2(), 'neutral', 'nach Prüfung'); assert.equal(await p.locator('#status').textContent(), 'Pause');
    await act(p, 'pause'); await e.waitForTimeout(500); assert.equal(await px2(), '255,255,255', 'nach Zeigen'); await shot(e, '12-klassenbildschirm');
    await act(p, 'next'); await act(p, 'pause'); await e.waitForTimeout(500); assert.equal(await px2(), 'neutral', 'Pause direkt nach einem Schritt');
    await act(p, 'pause'); await e.waitForTimeout(400); assert.equal(await px2(), '255,255,255');
    await e.close(); await p.waitForFunction(() => window.TR.output.status === 'none');
    assert.equal(await p.locator('#status').textContent(), 'Pause'); await shot(p, '13-getrennt-verloren');
  });
  await check('Beenden verwirft Bilder', async () => {
    await act(p, 'end'); await shot(p, '14-ende'); await act(p, 'discard');
    assert.deepEqual(await p.evaluate(() => window.__baked.map(c => c.width)), [1, 1]);
    assert.ok(await p.locator('#start').isVisible());
  });
  await check('Bild aus Datei, unlesbare Datei wird gemeldet', async () => {
    await act(p, 'compare');
    const jpg = Buffer.from((await p.evaluate(() => window.TR.examples.photos.A)).split(',')[1], 'base64');
    await p.setInputFiles('#file', [{ name: 'Mia.jpg', mimeType: 'image/jpeg', buffer: jpg }, { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('kaputt') }]);
    await p.waitForFunction(() => document.getElementById('toast').textContent);
    assert.match(await p.locator('#toast').textContent(), /nicht öffnen/); assert.ok(await p.locator('#edA').isVisible());
    await shot(p, '15-ein-foto'); await act(p, 'toMask'); assert.ok(!await p.locator('#edB').isVisible());
  });
  await check('Handy mit hohem Bildschirmfoto: Bild füllt die Fläche, Vollbild, Zoom, genau treffen', async () => {
    const q = await open(393, 700, true); await spy(q); await act(q, 'cover1');
    const png = Buffer.from(await q.evaluate(() => { const c = document.createElement('canvas'); c.width = 1080; c.height = 2340; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1080, 2340); x.fillStyle = '#123'; x.font = '44px sans-serif'; for (let i = 0; i < 28; i++) x.fillText(`Zeile ${i + 1}: 3x + ${i} = 15, also x = ?`, 60, 120 + i * 80); return c.toDataURL().split(',')[1]; }), 'base64');
    await q.setInputFiles('#file', [{ name: 'hoch.png', mimeType: 'image/png', buffer: png }]); await q.waitForSelector('#teach:visible'); await act(q, 'edit'); await shot(q, 'h1-verdecken');
    assert.ok((await q.locator('#edA').boundingBox()).height > 330, 'Bildfläche zu klein ' + (await q.locator('#edA').boundingBox()).height);
    await act(q, 'full'); const b = await q.locator('#edA').boundingBox(); assert.ok(b.height > 580, 'Vollbild ' + b.height); assert.ok(!await q.locator('header').isVisible()); await shot(q, 'h2-vollbild');
    const cdp = await q.context().newCDPSession(q), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await send('touchStart', [[180, 300]]); await send('touchMove', [[190, 310]]); await send('touchStart', [[190, 310], [230, 340]]);
    for (let i = 1; i < 9; i++) await send('touchMove', [[190 - 9 * i, 310 - 6 * i], [230 + 9 * i, 340 + 6 * i]]);
    await send('touchEnd', [[118, 262]]); await send('touchEnd', []);
    assert.equal(await q.locator('#save').isDisabled(), true, 'Zoomen darf keine Maske zeichnen'); assert.ok(await q.locator('.hand:visible').count());
    await send('touchStart', [[40, 300]]); for (let i = 1; i < 6; i++) await send('touchMove', [[40 + 50 * i, 300 + 7 * i]]); await send('touchEnd', []); await shot(q, 'h3-gezoomt');
    await act(q, 'hand'); await send('touchStart', [[200, 300]]); await send('touchMove', [[150, 200]]); await send('touchEnd', []); await act(q, 'hand');
    await act(q, 'full'); assert.match(await q.locator('#hint').textContent(), /^1 Schritt\.$/);
    await act(q, 'toTeach'); await act(q, 'full'); await shot(q, 'h4-unterricht-vollbild'); await act(q, 'pause'); await act(q, 'next'); assert.equal(await steps(q), 'open');
    await q.context().close();
  });
  await check('Handy: A und B einzeln, umschaltbar', async () => {
    const q = await open(393, 700, true); await spy(q); await act(q, 'photos'); await q.waitForTimeout(400);
    assert.ok(await q.locator('#edA').isVisible() && !await q.locator('#edB').isVisible()); await act(q, 'toMask');
    await drag(q, '#edA', [0.1, 0.4, 0.6, 0.12]); await act(q, 'side', 'B'); await q.waitForTimeout(100); await drag(q, '#edB', [0.1, 0.3, 0.6, 0.1]);
    assert.match(await q.locator('#hint').textContent(), /1 Schritt, gekoppelt/); await shot(q, 'h5-ab'); await q.context().close();
  });
  await check('Lückentext: antippen, Wortgruppe, Text ändern, aufdecken', async () => {
    const q = await open(1180, 820); await spy(q); await act(q, 'cloze');
    await q.fill('#text', 'Bei der Fotosynthese entstehen aus Kohlenstoffdioxid und Wasser mithilfe von Licht Glucose und <b>Sauerstoff</b>.'); await act(q, 'togaps');
    assert.equal(await q.locator('#words b').count(), 0, 'Eingabe ist Text, kein HTML');
    const w = t => q.locator('#words [data-w]', { hasText: new RegExp('^' + t + '$') });
    for (const t of ['Fotosynthese', 'Glucose', 'Sauerstoff']) await w(t).click();
    const a = await w('Kohlenstoffdioxid').boundingBox(), z = await w('Wasser').boundingBox();
    await q.mouse.move(a.x + 5, a.y + a.height / 2); await q.mouse.down(); await q.mouse.move(z.x + 5, z.y + z.height / 2, { steps: 8 }); await q.mouse.up();
    assert.equal(await q.locator('#words mark').count(), 4); await shot(q, 'l1-luecken');
    await act(q, 'totext'); await q.locator('#text').evaluate(e => { e.value = 'Merke: ' + e.value; e.dispatchEvent(new Event('input', { bubbles: true })); }); await act(q, 'togaps');
    assert.equal(await q.locator('#words mark').count(), 4); await act(q, 'clozeteach'); await act(q, 'pause'); await act(q, 'step', 3); await shot(q, 'l2-unterricht');
    assert.equal(await steps(q), 'closed closed open closed'); await q.context().close();
  });
  await check('Deutschszene: drei Runden', async () => {
    const q = await open(1180, 820); await act(q, 'german'); await shot(q, 'd1'); assert.equal(await steps(q), 'closed closed'); await act(q, 'pause'); await act(q, 'next'); await act(q, 'next');
    await act(q, 'round', 1); assert.equal(await steps(q), 'closed closed'); await act(q, 'next'); await shot(q, 'd2'); await act(q, 'round', 2); await shot(q, 'd3'); await q.context().close();
  });
  await check('Stift zeichnet statt aufzudecken, Neu verdecken entfernt Striche', async () => {
    const q = await open(1180, 820); await spy(q); await act(q, 'math'); await act(q, 'pause'); await act(q, 'pen');
    await q.mouse.move(150, 320); await q.mouse.down(); await q.mouse.move(420, 360, { steps: 6 }); await q.mouse.up(); await shot(q, 's1-stift');
    assert.equal(await steps(q), 'closed closed closed'); assert.equal(await q.evaluate(() => window.__last.s.strokes.length), 1);
    await act(q, 'cover'); assert.equal(await q.evaluate(() => window.__last.s.strokes.length), 0); await q.context().close();
  });
  await check('Schablone: sichern ohne Bild, neu einpassen, prüfen, löschen', async () => {
    const q = await open(1180, 820); await spy(q); await act(q, 'photos'); await q.waitForFunction(() => window.__dim('#edB')); await act(q, 'toMask');
    await drag(q, '#edA', [0.1, 0.4, 0.6, 0.12]); await drag(q, '#edB', [0.1, 0.3, 0.6, 0.1]); await q.fill('#question', 'Geheimer Text Mia'); await act(q, 'save');
    const raw = await q.evaluate(() => JSON.stringify({ ...localStorage })); assert.ok(raw.length < 600 && !/Mia|data:|image/.test(raw), raw);
    await act(q, 'home'); await act(q, 'discard'); await shot(q, 'v1-start'); await act(q, 'template', 0);
    const jpg = Buffer.from((await q.evaluate(() => window.TR.examples.photos.A)).split(',')[1], 'base64');
    await q.setInputFiles('#file', [1, 2].map(i => ({ name: i + '.jpg', mimeType: 'image/jpeg', buffer: jpg }))); await q.waitForSelector('#edB:visible'); await act(q, 'toMask');
    assert.match(await q.locator('#hint').textContent(), /Prüfe jede Fläche/); await shot(q, 'v2-eingepasst'); await act(q, 'toTeach'); assert.equal(await steps(q), 'closed');
    await act(q, 'end'); await act(q, 'discard'); await act(q, 'templateoff', 0); assert.equal(await q.locator('#templates').isVisible(), false); await q.context().close();
  });
  for (const [n, w, h, scheme] of [['hoch', 820, 1180, 'dark'], ['handy', 390, 780, 'light'], ['handyquer', 780, 390, 'light']]) await check('Layout ' + n, async () => {
    const q = await open(w, h, true, scheme); await spy(q);
    const fits = async name => { await shot(q, n + '-' + name); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' zu breit');
      const out = await q.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.closest('#start,#chips,.tools')).filter(b => { const r = b.getBoundingClientRect(); return r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map(b => b.textContent.trim())); assert.deepEqual(out, [], name); };
    await fits('start'); await act(q, 'german'); await fits('deutsch'); await act(q, 'end'); await act(q, 'discard'); await act(q, 'cloze'); await fits('text'); await act(q, 'home'); await act(q, 'discard'); await act(q, 'math'); await act(q, 'next'); await fits('mathe'); await act(q, 'end'); await act(q, 'discard');
    await act(q, 'photos'); await q.waitForTimeout(400); await fits('fotos'); await act(q, 'toMask'); await drag(q, '#edA', [0.1, 0.4, 0.6, 0.15]); await fits('masken');
    await q.context().close();
  });
  await check('Keine Netzzugriffe, keine Fehler', async () => { assert.deepEqual(net, []); assert.deepEqual(errors, []); });
  await browser.close();
  console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
