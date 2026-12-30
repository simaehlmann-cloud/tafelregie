// Ein Foto als normaler Start, Abdecken in der Stunde, Einstellungen und Rechtstexte: node tests/start.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'start-')); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(), errors = []; let ok = 0, bad = 0; const BLUE = /^0,0,25[45]$/;
  // Knöpfe unter „Mehr“ erst aufklappen
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more[hidden]').count() && await p.locator('#more ' + q).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); }, vis = (p, q) => p.locator(q).isVisible();
  const open = async (w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url);
    await p.evaluate(() => { const r = window.TR.render, f = r.classView; r.classView = (a, s) => { const o = f(a, s); if (a.id === 'stage') window.__l = { o, s }; return o; }; }); return p;
  };
  const photo = async p => { const png = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#00f'; x.fillRect(0, 0, 900, 700); return c.toDataURL().split(',')[1]; }), 'base64'); await p.setInputFiles('#file', { name: 'a.png', mimeType: 'image/png', buffer: png }); await p.waitForSelector('#teach:visible'); };
  const at = (p, u, v) => p.evaluate(([u, v]) => { const i = window.__l.o.A.image, c = document.getElementById('stage'), r = c.getBoundingClientRect(), d = c.width / r.width; return [r.left + (i[0] + u * i[2]) / d, r.top + (i[1] + v * i[3]) / d]; }, [u, v]);
  const colour = (p, u, v) => p.evaluate(([u, v]) => { const i = window.__l.o.A.image, c = document.getElementById('stage'); return [...c.getContext('2d').getImageData(i[0] + u * i[2], i[1] + v * i[3], 1, 1).data].slice(0, 3).join(); }, [u, v]);
  const drag = async (p, a, z) => { a = await at(p, ...a); z = await at(p, ...z); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...z, { steps: 5 }); await p.mouse.up(); };
  const check = async (name, w, h, f) => { const p = await open(w, h); try { await f(p); assert.deepEqual(errors, []); ok++; console.log('ok   ' + name); } catch (e) { bad++; errors.length = 0; console.log('FEHLER ' + name + ': ' + e.message); await p.screenshot({ path: out + '/fehler.png' }); } await p.context().close(); };
  for (const [n, w, h] of [['Tablet', 1100, 780], ['Handy', 360, 740]]) await check(`Ein Foto ohne Abdeckung zeigen, in der Stunde abdecken und öffnen (${n})`, w, h, async p => {
    const [ch] = await Promise.all([p.waitForEvent('filechooser'), act(p, 'cover1')]); assert.equal(ch.isMultiple(), true);
    await photo(p); assert.ok(!await vis(p, '#next')); assert.ok(!await vis(p, '#all')); assert.ok(await vis(p, '#pause')); assert.equal(await p.evaluate(() => window.__l.s.prompt), '');
    await act(p, 'pause'); assert.match(await colour(p, 0.5, 0.5), BLUE); await act(p, 'covering'); await drag(p, [0.3, 0.4], [0.7, 0.6]); assert.ok(await vis(p, '#next')); assert.equal(await colour(p, 0.35, 0.5), '248,189,143');
    await drag(p, [0.5, 0.9], [0.501, 0.901]); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 1, 'zu klein'); assert.equal(await colour(p, 0.35, 0.5), '248,189,143');
    await drag(p, [0.3, 0.1], [0.7, 0.3]); await act(p, 'covering'); await p.mouse.click(...await at(p, 0.35, 0.5)); assert.match(await colour(p, 0.35, 0.5), BLUE, 'antippen öffnet'); assert.equal(await colour(p, 0.35, 0.2), '248,189,143');
    await act(p, 'cover'); assert.equal(await colour(p, 0.35, 0.5), '248,189,143'); await p.screenshot({ path: `${out}/${n}.png` });
    await act(p, 'edit'); await act(p, 'toTeach'); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 2);
    await act(p, 'photoedit'); assert.ok(await vis(p, '#edA')); await act(p, 'direct'); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 2);
    // Anderes Foto: beginnt als Vorschau ohne die alten Abdeckungen
    await act(p, 'pause'); await act(p, 'newphoto'); await act(p, 'addphoto', 'pick'); assert.equal(await p.evaluate(() => document.body.dataset.phase), 'paused'); await p.evaluate(() => { window.__l = null; }); await photo(p); await p.waitForFunction(() => document.body.dataset.phase === 'preview'); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 0);
    await act(p, 'full'); assert.ok(!await vis(p, 'header')); assert.ok(!await vis(p, '#pen')); await act(p, 'full'); assert.ok(await vis(p, '#pen'));
    if (n === 'Handy') { const s = await p.locator('#stage').boundingBox(); assert.ok(s.height > h * 0.72, 'Bildfläche ' + s.height); }
  });
  const many = async (p, cols, input = '#file') => { const files = []; for (const c of cols) files.push({ name: c + '.png', mimeType: 'image/png', buffer: Buffer.from(await p.evaluate(c => { const k = document.createElement('canvas'); k.width = 900; k.height = 700; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 900, 700); return k.toDataURL().split(',')[1]; }, c), 'base64') }); await p.setInputFiles(input, files); };
  const deck = (p, v) => p.waitForFunction(v => document.getElementById('decknow').textContent === v, v), phase = p => p.evaluate(() => document.body.dataset.phase), tone = async p => { const [r, g, b] = (await colour(p, 0.5, 0.5)).split(',').map(Number); return r > 200 ? 'rot' : g > 100 ? 'grün' : b > 200 ? 'blau' : '?'; };
  for (const [n, w, h] of [['Tablet', 1100, 780], ['Handy', 360, 740]]) await check(`Mehrere Fotos: blättern, Abdeckungen bleiben, Ungesehenes erst als Vorschau (${n})`, w, h, async p => {
    await act(p, 'cover1'); await many(p, ['#f00', '#0a0', '#00f']); await deck(p, '1 / 3'); assert.equal(await tone(p), 'rot'); assert.ok(await vis(p, '#next'));
    await act(p, 'covering'); await drag(p, [0.1, 0.1], [0.3, 0.3]); await act(p, 'covering'); await act(p, 'pause'); assert.equal(await phase(p), 'live');
    await act(p, 'next'); await act(p, 'next'); await deck(p, '2 / 3'); assert.equal(await phase(p), 'preview', 'ungesehen'); assert.equal(await tone(p), 'grün'); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 0); await p.screenshot({ path: `${out}/mehrere-${n}.png` });
    await act(p, 'pause'); await act(p, 'back'); await deck(p, '1 / 3'); assert.equal(await phase(p), 'live', 'gesehen'); assert.equal(await p.evaluate(() => window.__l.s.state.open.length), 1, 'Aufdeckstand bleibt'); await act(p, 'cover');
    // Wischen
    const cdp = await p.context().newCDPSession(p), send = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }), swipe = async (a, z) => { a = await at(p, ...a); z = await at(p, ...z); await send('touchStart', [a]); for (let i = 1; i < 5; i++) await send('touchMove', [[a[0] + (z[0] - a[0]) * i / 4, a[1] + (z[1] - a[1]) * i / 4]]); await send('touchEnd', []); };
    await swipe([0.8, 0.5], [0.3, 0.52]); await deck(p, '2 / 3'); await swipe([0.3, 0.5], [0.8, 0.5]); await deck(p, '1 / 3'); assert.equal(await p.evaluate(() => window.__l.s.state.open.length), 0, 'Wischen über Abdeckungen öffnet nichts'); await swipe([0.4, 0.2], [0.5, 0.8]); await deck(p, '1 / 3'); await swipe([0.3, 0.5], [0.8, 0.5]); await deck(p, '1 / 3');
    // Zwei Finger blättern nicht
    const c = await at(p, 0.5, 0.5); await send('touchStart', [c]); await send('touchStart', [c, [c[0] + 40, c[1]]]); await send('touchMove', [[c[0] - 80, c[1]], [c[0] - 45, c[1]]]); await send('touchEnd', [[c[0] - 80, c[1]]]); await send('touchEnd', []); await deck(p, '1 / 3'); if (await vis(p, '#zoomout')) await act(p, 'zoomout');
    // Pause: beim Blättern Vorschau, nie sofort freigegeben
    await act(p, 'pause'); await p.locator('#deckon').click(); await deck(p, '2 / 3'); assert.equal(await phase(p), 'preview');
    // Kamera: ein Foto dazu, danach entfernen
    await act(p, 'newphoto'); await act(p, 'addphoto', 'shoot'); await many(p, ['#f00'], '#camera'); await deck(p, '4 / 4'); assert.equal(await phase(p), 'preview'); await act(p, 'droppage'); await deck(p, '4 / 4'); await act(p, 'droppage'); await deck(p, '3 / 3'); assert.equal(await tone(p), 'blau');
    // Bearbeiten trifft nur das sichtbare Foto
    await act(p, 'photoedit'); await act(p, 'direct'); await deck(p, '3 / 3'); await p.locator('#deckback').click(); assert.equal(await tone(p), 'grün'); await act(p, 'droppage'); await act(p, 'droppage'); await deck(p, '2 / 2'); await act(p, 'droppage'); await act(p, 'droppage'); assert.ok(!await vis(p, '#deck')); assert.equal(await tone(p), 'rot'); assert.equal(await p.evaluate(() => window.__l.s.masks.length), 1);
  });
  await check('Mehrere Fotos speichern, öffnen, überschreiben, Grenze', 1100, 780, async p => {
    await act(p, 'cover1'); await many(p, ['#f00', '#0a0', '#00f']); await deck(p, '1 / 3'); await p.locator('#deckon').click(); await act(p, 'covering'); await drag(p, [0.1, 0.1], [0.3, 0.3]); await act(p, 'covering');
    const keep = async () => { await act(p, 'end'); await act(p, 'keep'); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); await act(p, 'end'); await act(p, 'discard'); };
    await keep(); await p.reload(); await p.evaluate(() => { const r = window.TR.render, f = r.classView; r.classView = (a, s) => { const o = f(a, s); if (a.id === 'stage') window.__l = { o, s }; return o; }; });
    await act(p, 'lesson'); await deck(p, '1 / 3'); assert.equal(await tone(p), 'rot'); await act(p, 'pause'); await p.locator('#deckon').click(); assert.equal(await phase(p), 'preview'); assert.equal(await tone(p), 'grün'); assert.equal(await p.evaluate(() => window.__l.s.masks.length + '' + window.__l.s.state.open.length), '10'); assert.equal(await colour(p, 0.12, 0.12), '248,189,143');
    await act(p, 'droppage'); await act(p, 'droppage'); await keep(); assert.equal((await p.evaluate(() => window.TR.store.list())).length, 1); await act(p, 'lesson'); await deck(p, '1 / 2'); await p.locator('#deckon').click(); assert.equal(await tone(p), 'blau');
    await act(p, 'newphoto'); await act(p, 'addphoto', 'pick'); await many(p, Array(11).fill('#f00')); await deck(p, '3 / 12'); assert.match(await p.locator('#toast').textContent(), /12 Fotos/); assert.ok(await p.locator('#newphoto').isDisabled());
    await act(p, 'end'); await act(p, 'discard'); assert.ok(await vis(p, '#start')); await act(p, 'cover1'); await many(p, ['#00f']); await p.waitForSelector('#teach:visible'); assert.ok(!await vis(p, '#deck'));
  });
  for (const lang of ['de', 'en']) await check('Knopftexte passen auf schmale Handys (' + lang + ')', 360, 740, async p => {
    if (lang === 'en') { await act(p, 'settings'); await act(p, 'lang', 'en'); await p.locator('#setdlg [data-a=closedlg]').click(); }
    const cut = where => p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.textContent.trim() && !b.closest('.sheet')).filter(b => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return t.left < q.left - 0.5 || t.right > q.right + 0.5 || t.bottom > q.bottom + 1; }).map(b => b.textContent)).then(l => assert.deepEqual(l, [], where));
    await cut('Start'); await act(p, 'cover1'); await cut('Auswahl'); await many(p, ['#f00', '#0a0', '#00f']); await deck(p, '1 / 3'); await p.locator('#deckon').click(); await cut('Fotos'); await act(p, 'pause'); await act(p, 'more'); await cut('Mehr'); await act(p, 'photoedit'); await cut('Zuschneiden'); await act(p, 'toMask'); await cut('Abdecken'); await act(p, 'toTeach'); await act(p, 'covering'); await drag(p, [0.1, 0.1], [0.3, 0.3]); await cut('Stunde'); await act(p, 'full'); await cut('Vollbild'); await act(p, 'full'); await act(p, 'end'); await cut('Ende'); await act(p, 'discard'); await act(p, 'math'); await act(p, 'pause'); await cut('Mathe'); await act(p, 'photoedit'); await cut('Vergleich');
  });
  await check('Beenden während des Ladens: nichts kommt nach', 1100, 780, async p => {
    await act(p, 'cover1'); await p.evaluate(() => { const f = window.TR.image.fromFile; window.TR.image.fromFile = async k => { await new Promise(r => setTimeout(r, 300)); return f(k); }; }); await many(p, ['#f00', '#0a0', '#00f']); await p.waitForSelector('#teach:visible'); await act(p, 'end'); await act(p, 'discard'); await p.waitForTimeout(900); assert.ok(await vis(p, '#start'));
    await act(p, 'cover1'); await many(p, ['#00f']); await p.waitForSelector('#teach:visible'); assert.equal(await tone(p), 'blau'); assert.ok(!await vis(p, '#deck'));
  });
  await check('Pause und zweiter Finger brechen das Aufziehen ab', 1100, 780, async p => {
    await act(p, 'cover1'); await photo(p); await act(p, 'pause'); await act(p, 'covering');
    const a = await at(p, 0.3, 0.3), z = await at(p, 0.6, 0.6), n = () => p.evaluate(() => window.__l.s.masks.length); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...z); assert.equal(await n(), 1); await p.keyboard.press('p'); await p.mouse.up(); await act(p, 'pause'); assert.equal(await n(), 0); await act(p, 'covering');
    const cdp = await p.context().newCDPSession(p), send = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    await send('touchStart', [a]); await send('touchMove', [z]); assert.equal(await n(), 1); await send('touchStart', [z, a]); assert.equal(await n(), 0); await send('touchEnd', []);
  });
  await check('Foto ohne Abdeckung speichern und öffnen', 1100, 780, async p => {
    await act(p, 'cover1'); await photo(p); await act(p, 'end'); assert.ok(!await vis(p, '#sheet3')); await act(p, 'keep'); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent));
    await act(p, 'end'); await act(p, 'discard'); await act(p, 'lesson'); await p.waitForSelector('#teach:visible'); assert.match(await colour(p, 0.5, 0.5), BLUE);
    await act(p, 'end'); await act(p, 'discard'); await act(p, 'settings'); await act(p, 'wipesaved'); await act(p, 'wipesaved'); await p.waitForFunction(() => /gelöscht/.test(document.getElementById('toast').textContent)); assert.ok(await p.locator('#wipesaved').isDisabled()); assert.equal((await p.evaluate(() => window.TR.store.list())).length, 0);
  });
  await check('Einstellungen bleiben nach Neustart', 360, 740, async p => {
    await act(p, 'settings'); await act(p, 'theme', 'dark'); await act(p, 'strong', '1'); await act(p, 'lang', 'en'); assert.equal(await p.locator('#seth').textContent(), 'Settings'); await p.reload();
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme + document.documentElement.lang + window.TR.theme.now.mask), 'darken#f2994a'); await act(p, 'settings'); await act(p, 'theme', 'auto'); assert.equal(await p.evaluate(() => 'theme' in document.documentElement.dataset), false);
  });
  await check('Hilfe, Datenschutz, Impressum, Lizenzen', 360, 740, async p => {
    for (const [k, re] of [['privacy', /Verantwortlicher[^]*Ihre Rechte/], ['imprint', /§ 5 DDG[^]*Weyhe/], ['help', /Stellen abdecken/], ['licenses', /SIL OPEN FONT LICENSE[^]*Apache License/i]]) {
      await act(p, 'settings'); await p.locator(`#setbody [data-v=${k}]`).click(); assert.match(await p.locator('#textbody').textContent(), re); assert.ok(await p.evaluate(() => { const e = document.getElementById('textbody'); return e.scrollWidth <= e.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), 'Breite ' + k);
      await p.screenshot({ path: `${out}/${k}.png` }); await p.locator('#textdlg [data-a=closedlg]').click(); await p.locator('#setdlg [data-a=closedlg]').click();
    }
    await p.locator('.links [data-v=imprint]').click(); assert.ok(await vis(p, '#textdlg'));
  });
  await b.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
