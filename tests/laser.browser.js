// Laserpunkt, auch auf dem Klassenbildschirm: node tests/laser.browser.js [Ordner]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'laser-')); fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch(), errors = [];
  for (const [name, w, h] of [['tablet', 1100, 780], ['handy', 393, 780]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url); await p.evaluate(() => { const r = window.TR.render, f = r.classView; r.classView = (a, s) => { const o = f(a, s); if (a.id === 'stage') window.__p = { o, s, d: a.width / a.clientWidth }; return o; }; });
    const act = (a, v) => p.locator(`[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}:visible`).first().click(), steps = () => p.locator('#chips button').evaluateAll(x => x.map(k => k.dataset.s).join(' ')), on = () => p.locator('#laser').isVisible();
    // Mitte der ersten Fläche in A auf dem Bildschirm
    const spot = (s, i) => p.evaluate(([s, i]) => { const { o, s: sc, d } = window.__p, m = sc.masks.filter(k => k.slot === s)[i], im = o[s].image, r = document.getElementById('stage').getBoundingClientRect(); return [r.left + (im[0] + (m.rect[0] + m.rect[2] / 2) * im[2]) / d, r.top + (im[1] + (m.rect[1] + m.rect[3] / 2) * im[3]) / d]; }, [s, i]);
    const centre = () => p.locator('#laser').evaluate(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await act('math');
    // zweites Fenster verbinden
    await act('output'); await p.evaluate(() => { const r = Math.random; Math.random = () => { Math.random = r; return 0.5; }; });
    const [q] = await Promise.all([c.waitForEvent('page'), act('outtry')]); await p.waitForSelector('.nums'); await act('outcode', 55); await act('closedlg');
    const far = () => q.locator('#laser').isVisible();
    const a = await spot('A', 0).catch(() => null); if (!a) throw new Error('keine Fläche');
    await p.mouse.move(...a); await p.mouse.down(); await p.waitForTimeout(550); assert.equal(await on(), true); assert.equal(await far(), false, 'Vorschau: am Beamer kein Punkt'); await p.mouse.up();
    await act('pause'); await q.waitForSelector('#c:visible');
    const s1 = await spot('A', 0); await p.mouse.move(...s1); await p.mouse.down(); await p.waitForTimeout(150); assert.equal(await on(), false, 'zu früh'); await p.waitForTimeout(400); assert.equal(await on(), true, 'Punkt da');
    let k = await centre(); assert.ok(Math.hypot(k[0] - s1[0], k[1] - s1[1]) < 1.5, 'Lage ' + k + ' / ' + s1);
    const s2 = await spot('B', 1); await p.mouse.move(...s2, { steps: 5 }); k = await centre(); assert.ok(Math.hypot(k[0] - s2[0], k[1] - s2[1]) < 1.5);
    await q.waitForTimeout(120); assert.equal(await far(), true, 'Punkt am Beamer');
    // Der Punkt liegt dort ebenfalls auf der Fläche: links daneben ist Apricot
    const col = await q.evaluate(() => { const r = document.getElementById('laser').getBoundingClientRect(), c = document.getElementById('c'), k = Math.min(innerWidth / c.width, innerHeight / c.height), x = (r.left + r.width / 2 - innerWidth / 2) / k + c.width / 2, y = (r.top + r.height / 2 - innerHeight / 2) / k + c.height / 2; return [...c.getContext('2d').getImageData(x - 60, y, 1, 1).data].slice(0, 3).join(); });
    assert.equal(col, '248,189,143', 'Stelle am Beamer'); await p.screenshot({ path: `${out}/${name}.png` }); await q.screenshot({ path: `${out}/${name}-beamer.png` });
    await p.keyboard.press('p'); assert.equal(await on(), false); await q.waitForFunction(() => document.getElementById('laser').hidden && document.getElementById('c').hidden); await p.mouse.up();
    await act('pause'); await q.waitForSelector('#c:visible'); assert.equal(await steps(), 'closed closed closed', 'Halten deckt nichts auf');
    await p.mouse.move(...s1); await p.mouse.down(); await p.waitForTimeout(500); await p.mouse.up(); assert.equal(await on(), false); await q.waitForFunction(() => document.getElementById('laser').hidden); assert.equal(await steps(), 'closed closed closed');
    await p.mouse.click(...s1); assert.equal(await steps(), 'open closed closed', 'kurzes Tippen');
    await act('pen'); await p.mouse.move(...s1); await p.mouse.down(); await p.waitForTimeout(500); assert.equal(await on(), false, 'Stift hat Vorrang'); await p.mouse.up(); await act('pen');
    // echter Finger, dann zweiter Finger: Punkt geht aus
    const t = await c.newCDPSession(p), T = (type, pts) => t.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await T('touchStart', [s2]); await p.waitForTimeout(500); assert.equal(await on(), true, 'Finger'); await T('touchStart', [s2, s1]); assert.equal(await on(), false, 'zweiter Finger'); await T('touchEnd', []);
    // Unruhiger Finger: rollt vor und nach dem Auslösen, Punkt erscheint trotzdem und liegt sichtbar über dem Finger
    await p.waitForTimeout(100); const low = [s2[0], s2[1] + 30];
    await T('touchStart', [low]); for (const d of [5, 11, 15, 13]) { await p.waitForTimeout(60); await T('touchMove', [[low[0] + d, low[1] + d / 2]]); } await p.waitForTimeout(260); assert.equal(await on(), true, 'unruhiger Finger');
    k = await centre(); assert.ok(low[1] + 6 - k[1] > 40, 'über dem Finger ' + (low[1] - k[1])); if (name === 'handy') await p.screenshot({ path: out + '/finger.png' }); await T('touchEnd', []); assert.equal(await on(), false);
    // Unterer Rand: Der Finger darf dafür über die Knöpfe rutschen, dort wird nichts ausgelöst
    const edge = await p.evaluate(() => { const { o, d } = window.__p, f = o.B.frame, r = document.getElementById('stage').getBoundingClientRect(); return r.top + (f[1] + f[3]) / d; }), before = await steps();
    await T('touchStart', [low]); await p.waitForTimeout(450); await T('touchMove', [[low[0], edge + 56]]); k = await centre(); assert.ok(Math.abs(k[1] - edge) < 2, 'unterer Rand ' + k[1] + ' / ' + edge);
    await q.waitForTimeout(120); assert.equal(await far(), true, 'unten auch am Beamer'); await T('touchEnd', []); assert.equal(await steps(), before);
    const was = await steps(); await act('pointer'); await T('touchStart', [low]); assert.equal(await on(), true, 'Knopf Laser: sofort'); await T('touchMove', [[low[0] - 40, low[1]]]); await T('touchEnd', []); assert.equal(await on(), false); assert.equal(await steps(), was);
    await act('pointer'); await T('touchStart', [s1]); await T('touchEnd', []); assert.notEqual(await steps(), was, 'danach deckt Tippen wieder auf');
    // Gezoomt: langes Halten zeigt den Punkt, schnelles Ziehen verschiebt nur
    await p.mouse.move(...s1); await p.mouse.wheel(0, -500); await T('touchStart', [low]); for (let i = 1; i < 6; i++) await T('touchMove', [[low[0] - i * 12, low[1]]]); await p.waitForTimeout(450); assert.equal(await on(), false, 'Ziehen im Zoom'); await T('touchEnd', []);
    await T('touchStart', [low]); await p.waitForTimeout(450); assert.equal(await on(), true, 'Halten im Zoom'); await T('touchEnd', []);
    console.log('ok   Laserpunkt ' + name); await c.close();
  }
  assert.deepEqual(errors, []); await b.close();
})().catch(e => { console.log('FEHLER ' + e.message); process.exit(1); });
