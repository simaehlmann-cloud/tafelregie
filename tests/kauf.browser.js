// Kostenlos, Probestunden, Kauf und Wiederherstellen mit nachgebildetem App Store: node tests/kauf.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = require('./server'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'kauf-')); fs.mkdirSync(out, { recursive: true });
// Nur Prüfungen, deren Name NUR enthält
const only = process.env.NUR || '';
(async () => {
  const b = await chromium.launch(), errors = []; let bad = 0, ok = 0; const jobs = [];
  const open = async (o = {}) => {
    const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, locale: o.en ? 'en-GB' : 'de-DE', hasTouch: true, deviceScaleFactor: 2 }), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    if (!o.android) await p.addInitScript({ path: path.join(__dirname, 'kauf-attrappe.js') });
    await p.addInitScript(o => { if (!window.name) { window.name = 'einmal'; localStorage.setItem('einstellungen', JSON.stringify({ tools: 'all', tour: 'done' })); if (o.used) localStorage.setItem('probestunden', o.used); } if (window.__store) Object.assign(window.__store, o.set || {}); }, o);
    await p.goto(url); await p.waitForTimeout(80); return p;
  };
  const tap = (p, a, v) => p.locator(`[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}:visible`).last().click();
  const shop = p => p.evaluate(() => document.getElementById('prodlg').open), sees = (p, q) => p.locator(q).isVisible(), left = p => p.evaluate(() => window.TR.shop.left), screen = p => p.evaluate(() => document.body.dataset.screen + '/' + (document.body.dataset.phase || ''));
  const toast = p => p.locator('#toast').textContent();
  const photo = async (p, a) => { const buffer = Buffer.from(await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 700); x.fillStyle = '#111'; x.fillText('x', 50, 50); return c.toDataURL().split(',')[1]; }), 'base64');
    const [f] = await Promise.all([p.waitForEvent('filechooser'), a()]); await f.setFiles({ name: 'a.png', mimeType: 'image/png', buffer }); await p.waitForTimeout(400); };
  const own = async p => { await p.fill('#text', 'Der Hund bellt laut.'); await tap(p, 'togaps'); await p.locator('#words [data-w="1"]').click(); await tap(p, 'clozeteach'); };
  const check = (name, o, f) => name.includes(only) && jobs.push(async () => { let p; try { p = await open(o); await f(p); ok++; console.log('ok   ' + name); } catch (e) { bad++; console.log('FEHLER ' + name + ': ' + e.message); if (p) await p.screenshot({ path: `${out}/fehler-${bad}.png` }); } finally { if (p) await p.context().close(); } });

  check('Kostenlos: Foto zeigen, abdecken, markieren, Laser, Timer und Beispiele ohne Hinweis', {}, async p => {
    await photo(p, () => tap(p, 'cover1')); await tap(p, 'covering'); await tap(p, 'covering'); await tap(p, 'pen'); await tap(p, 'pointer'); await tap(p, 'pause'); assert.equal(await screen(p), 'teach/live'); assert.ok(!await shop(p));
    assert.equal(await left(p), 3); assert.ok(!(await p.evaluate(() => window.__store.calls)).includes('price'), 'ohne Kaufansicht keine Anfrage');
    await tap(p, 'end'); await tap(p, 'discard'); for (const a of ['math', 'german', 'photos']) { await tap(p, a); if (a === 'photos') { await p.waitForTimeout(500); await tap(p, 'toMask'); assert.ok(!await shop(p)); await tap(p, 'home'); } else { await tap(p, 'pause'); assert.equal(await screen(p), 'teach/live', a); await tap(p, 'end'); } await tap(p, 'discard'); }
    assert.equal(await left(p), 3);
  });
  check('Probestunde: zählt erst beim Zeigen und nur einmal, danach alles frei in dieser Stunde', {}, async p => {
    assert.ok(await p.locator('[data-a=cloze].pro').count()); await tap(p, 'cloze'); assert.ok(await shop(p)); assert.equal(await screen(p), 'start/'); await p.waitForFunction(() => /1,99/.test(document.getElementById('probuy').textContent));
    await p.screenshot({ path: `${out}/angebot.png` }); await tap(p, 'protrial'); assert.equal(await screen(p), 'text/'); assert.equal(await left(p), 3);
    await own(p); assert.equal(await left(p), 3, 'Vorschau zählt nicht'); await tap(p, 'pause'); assert.equal(await left(p), 2); await tap(p, 'pause'); await tap(p, 'pause'); assert.equal(await left(p), 2, 'Pause zählt nicht erneut');
    await tap(p, 'more'); await tap(p, 'keep'); assert.ok(!await shop(p)); await tap(p, 'keepsave'); await p.waitForFunction(() => !document.getElementById('keepdlg').open); assert.equal(await left(p), 2);
    await tap(p, 'end'); await tap(p, 'discard'); await tap(p, 'cloze'); assert.match(await p.locator('#protrials').textContent(), /2 von 3/); await tap(p, 'closedlg'); assert.equal(await screen(p), 'start/');
    await tap(p, 'lesson'); await p.waitForTimeout(300); assert.equal(await screen(p), 'teach/preview'); await tap(p, 'pause'); assert.equal(await screen(p), 'teach/live', 'Gespeichertes bleibt zeigbar'); assert.equal(await left(p), 2);
    await p.reload(); assert.equal(await left(p), 2, 'bleibt nach Neustart');
  });
  check('Probestunde für PDF und Speichern überlebt die Dateiauswahl', {}, async p => {
    await tap(p, 'cover1pdf'); assert.ok(await shop(p)); const [f] = await Promise.all([p.waitForEvent('filechooser'), tap(p, 'protrial')]); await f.setFiles(path.join(__dirname, 'material/drei-seiten.pdf'));
    await p.locator('#pages button').first().click(); await tap(p, 'pdfuse'); await p.waitForFunction(() => document.body.dataset.screen === 'teach'); await tap(p, 'more'); await tap(p, 'keep'); assert.ok(!await shop(p)); assert.equal(await left(p), 3); await tap(p, 'keepsave'); await p.waitForFunction(() => !document.getElementById('keepdlg').open); assert.equal(await left(p), 2, 'Speichern zählt'); await tap(p, 'pause'); assert.equal(await left(p), 2);
  });
  check('Aufgebraucht: nur Kauf, in der Stunde nie ein Angebot, Kauf schaltet sofort frei', { used: '3' }, async p => {
    await photo(p, () => tap(p, 'cover1')); await tap(p, 'pause'); await tap(p, 'more'); await tap(p, 'keep'); assert.ok(!await shop(p), 'live kein Fenster'); assert.match(await toast(p), /nach der Stunde/); assert.equal(await screen(p), 'teach/live');
    await tap(p, 'more'); await tap(p, 'toolbox'); await tap(p, 'usetool', 'sheet').catch(() => {}); await p.keyboard.press('Escape'); await tap(p, 'end'); await tap(p, 'keep'); assert.ok(await shop(p)); assert.ok(!await sees(p, '#probuy')); assert.ok(!await sees(p, '#protrial')); assert.ok(await sees(p, '#proafter')); await tap(p, 'closedlg'); await tap(p, 'discard');
    await tap(p, 'compare'); assert.ok(!await sees(p, '#protrial')); await p.waitForFunction(() => !document.getElementById('probuy').disabled); await p.evaluate(() => { window.__store.buy = 'cancelled'; }); await tap(p, 'probuy'); await p.waitForTimeout(60); assert.ok(!await p.evaluate(() => window.TR.shop.owned)); assert.equal(await p.locator('#pronote').textContent(), '');
    for (const [r, m] of [['pending', /genehmigt/], ['!offline', /Verbindung/], ['!notallowed', /nicht erlaubt/], ['!failed', /Freigeschaltet wurde nichts/]]) { await p.evaluate(r => { window.__store.buy = r; }, r); await tap(p, 'probuy'); await p.waitForFunction(() => !document.getElementById('probuy').disabled); assert.match(await p.locator('#pronote').textContent(), m); assert.ok(!await p.evaluate(() => window.TR.shop.owned), r); }
    await p.evaluate(() => { window.__store.buy = 'owned'; }); await tap(p, 'probuy'); await p.waitForFunction(() => window.TR.shop.owned); await p.waitForTimeout(50); await p.screenshot({ path: `${out}/gekauft.png` }); await tap(p, 'prodone'); assert.equal(await screen(p), 'clean/'); assert.equal(await p.locator('.pro').count(), 0);
  });
  check('Wiederherstellen: nichts gefunden, abgebrochen, gefunden', { used: '3' }, async p => {
    await tap(p, 'shop'); assert.ok(await sees(p, '#prorestore')); await tap(p, 'prorestore'); await p.waitForFunction(() => /kein Kauf/.test(document.getElementById('pronote').textContent)); await p.evaluate(() => { window.__store.restore = 'cancelled'; }); await tap(p, 'prorestore'); await p.waitForFunction(() => !document.getElementById('pronote').textContent);
    await p.evaluate(() => { window.__store.restore = 'owned'; }); await tap(p, 'prorestore'); await p.waitForFunction(() => window.TR.shop.owned); assert.match(await p.locator('#prolead').textContent(), /freigeschaltet/); await tap(p, 'prodone'); await tap(p, 'compare'); assert.ok(!await shop(p));
  });
  check('Offline nach Kauf: frei ohne Antwort des Systems, leere Antwort sperrt nicht, Erstattung schon', {}, async p => {
    await p.waitForTimeout(50); await p.evaluate(() => window.__store.set('owned', 'Production')); assert.ok(await p.evaluate(() => window.TR.shop.owned)); await p.evaluate(() => { window.__store.mute = true; window.__store.set('owned'); }); await p.reload(); assert.ok(await p.evaluate(() => window.TR.shop.owned), 'ohne Antwort'); await tap(p, 'cloze'); assert.ok(!await shop(p));
    await p.waitForTimeout(50); await p.evaluate(() => window.__store.set('none')); assert.ok(await p.evaluate(() => window.TR.shop.owned), 'leere Antwort'); await p.evaluate(() => window.__store.set('revoked')); assert.ok(!await p.evaluate(() => window.TR.shop.owned), 'erstattet'); await p.reload(); assert.ok(!await p.evaluate(() => window.TR.shop.owned));
    await p.waitForTimeout(50); await p.evaluate(() => window.__store.set('owned', 'Sandbox')); await p.evaluate(() => window.__store.set('none')); assert.ok(!await p.evaluate(() => window.TR.shop.owned), 'Testkauf folgt der Antwort');
  });
  check('Genehmigung während der Stunde stört nicht', { used: '3' }, async p => { await photo(p, () => tap(p, 'cover1')); await tap(p, 'pause'); const before = await toast(p); await p.evaluate(() => window.__store.set('owned')); assert.ok(await p.evaluate(() => window.TR.shop.owned)); assert.equal(await screen(p), 'teach/live'); assert.ok(!await shop(p)); assert.equal(await toast(p), before); });
  check('Rückkehr in die App: Genehmigung wird auch ohne Meldung bemerkt', {}, async p => {
    await p.waitForTimeout(50); await p.evaluate(() => { window.__store.state = 'owned'; }); assert.ok(!await p.evaluate(() => window.TR.shop.owned)); await p.evaluate(() => document.dispatchEvent(new Event('resume'))); await p.waitForFunction(() => window.TR.shop.owned);
  });
  check('App Store nicht erreichbar: Hinweis, erneut abrufen, Probestunde geht', { set: { price: '!offline' } }, async p => {
    await tap(p, 'compare'); await p.waitForFunction(() => /Internet/.test(document.getElementById('pronote').textContent)); assert.ok(!await sees(p, '#probuy')); await p.evaluate(() => { window.__store.price = '1,99 €'; }); await tap(p, 'proprice'); await p.waitForFunction(() => /1,99/.test(document.getElementById('probuy').textContent)); assert.ok(await sees(p, '#probuy')); await tap(p, 'protrial'); assert.equal(await screen(p), 'clean/');
  });
  check('App Store antwortet gar nicht: nach 20 Sekunden ein Hinweis', {}, async p => {
    await p.evaluate(() => { const f = window.setTimeout; window.setTimeout = (g, ms) => f(g, ms === 20000 ? 200 : ms); window.__price = window.ZeigewerkKauf.price; window.ZeigewerkKauf.price = () => {}; }); await tap(p, 'compare'); assert.ok(await p.locator('#probuy').isDisabled()); await p.waitForFunction(() => /Keine Verbindung/.test(document.getElementById('pronote').textContent));
    await p.evaluate(() => { window.ZeigewerkKauf.price = window.__price; }); await tap(p, 'proprice'); await p.waitForFunction(() => /1,99/.test(document.getElementById('probuy').textContent));
  });
  check('Umweg über Beispiele: eigener Text und eigene Fotos fragen vor dem Zeigen', {}, async p => {
    await tap(p, 'german'); await tap(p, 'more'); await tap(p, 'edit'); await tap(p, 'totext'); await own(p); await tap(p, 'pause'); assert.ok(await shop(p)); assert.equal(await screen(p), 'teach/preview'); await tap(p, 'protrial'); assert.equal(await screen(p), 'teach/live'); assert.equal(await left(p), 2); await tap(p, 'end'); await tap(p, 'discard');
    await tap(p, 'photos'); await p.waitForTimeout(500); await p.evaluate(() => {}); await p.locator('[data-a=replace]:visible').first().click(); await photo(p, () => p.locator('.panel [data-a=pick]:visible').first().click()); await tap(p, 'toMask'); assert.ok(!await shop(p));
  });
  check('Arbeitsblatt im Beispiel frei, mit eigenem Foto nicht', {}, async p => {
    await tap(p, 'demo'); await tap(p, 'more'); await tap(p, 'sheet'); assert.ok(!await shop(p)); await tap(p, 'closedlg'); await tap(p, 'more'); await tap(p, 'keep'); assert.ok(await shop(p)); await tap(p, 'closedlg'); await tap(p, 'end'); await tap(p, 'discard'); await photo(p, () => tap(p, 'cover1')); await tap(p, 'covering');
    const r = await p.locator('#stage').boundingBox(); await p.mouse.move(r.x + 100, r.y + 300); await p.mouse.down(); await p.mouse.move(r.x + 250, r.y + 380, { steps: 5 }); await p.mouse.up(); await tap(p, 'more'); await tap(p, 'sheet'); assert.ok(await shop(p));
  });
  check('Android und Browser: alles frei, kein Kauf sichtbar', { android: true }, async p => { assert.ok(!await sees(p, '#shoplink')); assert.equal(await p.locator('.pro').count(), 0); await tap(p, 'compare'); assert.ok(!await shop(p)); await tap(p, 'home'); await tap(p, 'discard'); await tap(p, 'settings'); assert.equal(await p.locator('#setbody [data-a=shop]').count(), 0); });
  for (const [n, w, h, en] of [['handy', 390, 844], ['klein', 320, 568], ['quer', 740, 360], ['ipad', 1032, 1376], ['handy-en', 390, 844, true]]) check('Kaufansicht passt: ' + n, { w, h, en }, async p => {
    await p.screenshot({ path: `${out}/start-${n}.png` }); await tap(p, 'shop'); await p.waitForFunction(() => /1,99/.test(document.getElementById('probuy').textContent)); const d = await p.evaluate(() => { const d = document.getElementById('prodlg'), r = d.getBoundingClientRect(); return { x: d.scrollWidth - d.clientWidth, t: r.top, b: innerHeight - r.bottom }; }); assert.ok(d.x <= 0 && d.t >= 0 && d.b >= 0, JSON.stringify(d)); assert.ok(!/pro[A-Z_]/.test(await p.locator('#prodlg').innerText())); await p.screenshot({ path: `${out}/kauf-${n}.png` });
  });
  // Randabstände wie auf einem iPhone mit Dynamic Island: kein Fenster ragt hinein
  for (const [n, w, h, i] of [['hoch', 402, 874, { top: 62, bottom: 34, left: 0, right: 0 }], ['quer', 874, 402, { top: 0, bottom: 21, left: 62, right: 62 }]]) check('Fenster im sicheren Bereich: ' + n, { w, h }, async p => {
    await (await p.context().newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: i }); await p.waitForTimeout(100);
    const fits = async id => { const r = await p.evaluate(id => { const d = document.getElementById(id), r = d.getBoundingClientRect(); return [d.open, r.top, innerHeight - r.bottom, r.left, innerWidth - r.right]; }, id); assert.ok(r[0] && r[1] >= i.top && r[2] >= i.bottom && r[3] >= i.left && r[4] >= i.right, id + ' ' + r); await p.screenshot({ path: `${out}/rand-${n}-${id}.png` }); };
    await tap(p, 'shop'); await fits('prodlg'); await tap(p, 'closedlg'); await tap(p, 'settings'); await fits('setdlg'); await p.locator('#setdlg > .stack [data-a=closedlg]').click(); await p.locator('.links [data-v=help]').click(); await fits('textdlg'); await p.locator('#textdlg [data-a=closedlg]').click();
    await tap(p, 'demo'); await tap(p, 'more'); await tap(p, 'toolbox'); await fits('tooldlg'); await p.locator('#tooldlg [data-a=closedlg]').click(); await tap(p, 'more'); await tap(p, 'sheet'); await fits('sheetdlg');
  });
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
  await b.close(); if (errors.length) { bad++; console.log('FEHLER Skriptfehler: ' + errors.join(' | ')); }
  console.log(`${ok} bestanden, ${bad} fehlgeschlagen. Bilder: ${out}`); process.exit(bad ? 1 : 0);
})();
