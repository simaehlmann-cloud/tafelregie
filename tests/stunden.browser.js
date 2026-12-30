// Gespeicherte Stunden und die drei weiteren Beispiele: node tests/stunden.browser.js [Ordner für Bildschirmfotos]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tafel-')); fs.mkdirSync(out, { recursive: true });
let ok = 0, bad = 0;
(async () => {
  const browser = await chromium.launch(), errors = [];
  async function open(w, h, ctx) {
    ctx = ctx || await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-DE' }); const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url); await p.evaluate(() => { const r = window.TR.render, c = r.classView; r.classView = (a, s) => { window.__last = s; return c(a, s); }; }); return p;
  }
  const lang = async p => { await act(p, 'settings'); await p.locator('#setbody [data-a=lang][aria-pressed=false]').click(); await p.locator('#setdlg [data-a=closedlg]').click(); };
  // Knöpfe unter „Mehr“ erst aufklappen
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more[hidden]').count() && await p.locator('#more ' + q).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); };
  const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png') });
  const steps = p => p.locator('#chips button').evaluateAll(b => b.map(x => x.dataset.s).join(' '));
  const raw = p => p.evaluate(() => new Promise(r => { const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const q = o.result.transaction('stunden').objectStore('stunden').getAll(); q.onsuccess = () => { o.result.close(); r(q.result); }; }; }));
  // Was wirklich auf dem Gerät liegt, als Text. Muss ohne lesbare Inhalte sein.
  const disk = p => p.evaluate(async () => { const o = await new Promise(r => { const q = indexedDB.open('tafelregie'); q.onsuccess = () => r(q.result); }); const all = await new Promise(r => { const q = o.transaction('stunden').objectStore('stunden').getAll(); q.onsuccess = () => r(q.result); }); o.close(); const d = new TextDecoder('latin1'); return all.map(l => JSON.stringify(l) + (l.head ? d.decode(l.head.data) + d.decode(l.body.data) : '')).join('\n'); });
  const list = p => p.evaluate(() => window.TR.store.list());
  const save = async (p, name) => { await p.fill('#keepname', name); await act(p, 'keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); };
  const leave = async p => { await act(p, 'home'); await act(p, 'discard'); };
  const tests = {
    async 'Heftvergleich speichern, nach Neustart öffnen, überschreiben, löschen'() {
      const p = await open(1100, 780); await act(p, 'photos'); await p.waitForSelector('#edB:visible'); await act(p, 'tool', 'redact');
      const b = await p.locator('#edA').boundingBox(); const dim = await p.evaluate(() => { const c = window.TR.image; return c.fromSource(window.TR.examples.photos.A).then(k => [k.width, k.height]); }), k = Math.min((b.width - 32) / dim[0], (b.height - 32) / dim[1]), at = (u, v) => [b.x + b.width / 2 + (u - 0.5) * dim[0] * k, b.y + b.height / 2 + (v - 0.5) * dim[1] * k];
      await p.mouse.move(...at(0.6, 0.06)); await p.mouse.down(); await p.mouse.move(...at(0.98, 0.22), { steps: 3 }); await p.mouse.up();
      await act(p, 'toMask'); for (const id of ['#edA', '#edB']) { const r = await p.locator(id).boundingBox(); await p.mouse.move(r.x + r.width * 0.3, r.y + r.height * 0.45); await p.mouse.down(); await p.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.53, { steps: 3 }); await p.mouse.up(); }
      await p.fill('#question', 'Wer hat recht?'); await act(p, 'toTeach'); await act(p, 'pause'); await act(p, 'next'); await act(p, 'pen'); await p.mouse.move(300, 300); await p.mouse.down(); await p.mouse.move(350, 330); await p.mouse.up();
      await act(p, 'end'); await shot(p, 'k0-ende'); await act(p, 'keep'); await shot(p, 'k1-speichern'); await save(p, '<b>Klasse 7</b>'); await leave(p);
      const d = await raw(p); assert.equal(d.length, 1); assert.deepEqual(Object.keys(d[0]).sort(), ['body', 'head', 'id', 'version']); assert.ok(!/Klasse|recht|data:image|masks/.test(await disk(p)), 'lesbare Inhalte in der Datenbank');
      const inner = await p.evaluate(async id => { const l = await window.TR.store.load(id); delete l.images; delete l.more; return Object.keys(l).sort(); }, d[0].id); assert.deepEqual(inner, ['bank', 'gaps', 'id', 'kind', 'marks', 'masks', 'name', 'promptKeys', 'question', 'slots', 'staggered', 'text', 'time', 'version']);
      const q = await open(1100, 780, p.context()); await q.waitForSelector('#lessons button'); await shot(q, 'k2-start'); assert.equal(await q.locator('#lessons b').count(), 0); await act(q, 'lesson');
      await q.waitForSelector('#stage:visible'); assert.equal(await steps(q), 'closed'); assert.equal(await q.locator('#status').textContent(), 'Nur Vorschau'); await shot(q, 'k3-geoeffnet');
      assert.deepEqual(await q.evaluate(() => [window.__last.prompt, window.__last.strokes.length]), ['Wer hat recht?', 0]);
      const black = await q.evaluate(() => { const i = window.__last.slots.A.image, x = i.getContext('2d'), e = x.getImageData(i.width * 0.72, i.height * 0.12, 40, 30).data; return Math.max(...e.filter((_, k) => k % 4 < 3)); }); assert.ok(black < 12, 'Schwärzung ' + black);
      await act(q, 'edit'); await act(q, 'keep'); assert.equal(await q.inputValue('#keepname'), '<b>Klasse 7</b>'); await save(q, 'Klasse 7'); assert.equal((await raw(q)).length, 1); await leave(q);
      await q.waitForFunction(() => document.querySelector('#lessons button').textContent === 'Klasse 7'); await act(q, 'lessonoff'); assert.equal((await raw(q)).length, 1); await act(q, 'lessonoff'); await q.waitForFunction(() => document.getElementById('lessons').hidden); assert.equal((await raw(q)).length, 0);
    },
    async 'Lückentext speichern und öffnen'() {
      const p = await open(1100, 780); await act(p, 'cloze'); await p.fill('#text', 'Rot und blau sind Farben.'); await act(p, 'togaps'); await p.locator('#words [data-w="0"]').click(); await p.locator('#words [data-w="2"]').click();
      await act(p, 'keep'); await save(p, 'Farben'); await leave(p); await p.waitForSelector('#lessons button'); await act(p, 'lesson'); await p.waitForSelector('#stage:visible'); assert.equal(await steps(p), 'closed closed'); await act(p, 'edit'); assert.equal(await p.locator('#words mark').count(), 2);
    },
    async 'Speicher voll: Fehler wird gemeldet, alte Fassung bleibt'() {
      const p = await open(1100, 780); await act(p, 'math'); await act(p, 'end'); await act(p, 'keep'); await save(p, 'Alt');
      await p.evaluate(() => { IDBObjectStore.prototype.put = function () { this.transaction.abort(); return {}; }; }); await act(p, 'end'); await act(p, 'keep'); await p.fill('#keepname', 'Neu'); await act(p, 'keepsave');
      await p.waitForFunction(() => /nicht geklappt/.test(document.getElementById('keepnote').textContent)); assert.equal((await list(p))[0].name, 'Alt');
    },
    async 'Alte unverschlüsselte Stunde wird umgestellt und lässt sich öffnen'() {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 780 }, locale: 'de-DE' });
      // Datenbank anlegen, wie es 0.2.3 tat, bevor die App startet
      const z = await ctx.newPage(); await z.goto('file://' + path.join(__dirname, '../www/vendor/andika/LICENSE.txt'));
      await z.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('tafelregie', 1); r.onupgradeneeded = () => r.result.createObjectStore('stunden', { keyPath: 'id' }); r.onerror = no;
        r.onsuccess = () => { const x = r.result.transaction('stunden', 'readwrite'); x.objectStore('stunden').put({ id: '17', version: 1, time: 17, name: 'Altbestand', kind: 'cloze', slots: {}, masks: [{ slot: 'A', rect: [0.1, 0.1, 0.2, 0.1], step: 1 }], text: 'Rot und blau.', gaps: [{ from: 0, to: 3 }], question: null, promptKeys: null, staggered: false, bank: false }); x.oncomplete = () => { r.result.close(); ok(); }; }; }));
      const p = await open(0, 0, ctx); await p.waitForSelector('#lessons button'); assert.equal(await p.locator('#lessons button').first().textContent(), 'Altbestand');
      await p.waitForFunction(async () => (await new Promise(r => { const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const q = o.result.transaction('stunden').objectStore('stunden').getAll(); q.onsuccess = () => { o.result.close(); r(q.result); }; }; }))[0].version === 2);
      assert.ok(!/Altbestand|Rot und/.test(await disk(p))); await p.reload(); await p.waitForSelector('#lessons button'); await act(p, 'lesson'); await p.waitForSelector('#stage:visible'); assert.equal(await steps(p), 'closed');
    },
    async 'Falscher Schlüssel oder veränderte Daten: ehrlich gemeldet, nichts gelöscht, Entfernen geht'() {
      const p = await open(1100, 780); await act(p, 'math'); await act(p, 'end'); await act(p, 'keep'); await save(p, 'Eins'); await leave(p); await p.waitForSelector('#lessons button');
      await p.evaluate(() => new Promise(async r => { const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const x = o.result.transaction('schluessel', 'readwrite'); x.objectStore('schluessel').put(k, 'schluessel'); x.oncomplete = () => { o.result.close(); r(); }; }; }));
      await p.reload(); await p.waitForSelector('#lessons button'); assert.equal(await p.locator('#lessons button').first().textContent(), 'Nicht mehr lesbar'); await act(p, 'lesson'); await p.waitForFunction(() => /nicht mehr öffnen/.test(document.getElementById('toast').textContent)); assert.equal((await raw(p)).length, 1);
      await act(p, 'lessonoff'); await act(p, 'lessonoff'); await p.waitForFunction(() => document.getElementById('lessons').hidden); assert.equal((await raw(p)).length, 0);
    },
    async 'Alles löschen entfernt Stunden und tauscht den Schlüssel'() {
      const p = await open(1100, 780); await act(p, 'math'); await act(p, 'end'); await act(p, 'keep'); await save(p, 'Weg'); const old = (await raw(p))[0]; assert.equal(old.version, 2); await leave(p); await p.waitForSelector('#lessons button');
      const before = await p.evaluateHandle(() => window.TR.store.list().then(() => new Promise(r => { const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const q = o.result.transaction('stunden').objectStore('stunden').getAll(); q.onsuccess = () => { o.result.close(); r(q.result[0]); }; }; })));
      await act(p, 'settings'); await act(p, 'wipesaved'); await act(p, 'wipesaved'); await p.waitForFunction(() => /sind gelöscht/.test(document.getElementById('toast').textContent)); assert.equal((await raw(p)).length, 0);
      // Alte Fassung zurückspielen: mit dem neuen Schlüssel unlesbar
      await p.evaluate(l => new Promise(r => { const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const x = o.result.transaction('stunden', 'readwrite'); x.objectStore('stunden').put(l); x.oncomplete = () => { o.result.close(); r(); }; }; }), before); assert.equal((await list(p))[0].state, 'lost');
    },
    async 'Englisch: erst Zeitangabe, dann Verb'() {
      const p = await open(1100, 780); await act(p, 'scene', 'english'); assert.equal(await steps(p), 'closed closed closed closed'); await shot(p, 'e1'); await act(p, 'pause'); await act(p, 'next'); await act(p, 'next'); await shot(p, 'e2');
      assert.deepEqual(await p.evaluate(() => window.__last.masks.map(m => m.slot + m.step).sort()), ['A2', 'A4', 'B1', 'B3']);
      await act(p, 'all'); await act(p, 'all'); await shot(p, 'e3');
    },
    async 'Biologie: versetzt, dann Lückentext, Sprachwechsel'() {
      const p = await open(1100, 780); await act(p, 'scene', 'biology'); await shot(p, 'b1'); await act(p, 'pause'); await act(p, 'next'); assert.equal(await steps(p), 'part closed closed'); await act(p, 'next'); await shot(p, 'b2'); await lang(p); await act(p, 'all'); await act(p, 'all'); await shot(p, 'b3'); await lang(p);
      await act(p, 'round', 1); assert.equal(await steps(p), 'closed closed closed closed'); await shot(p, 'b4'); await act(p, 'round', 0); assert.equal(await steps(p), 'closed closed closed');
    },
    async 'Physik: Messwert und Punkt nacheinander'() {
      const p = await open(1100, 780); await act(p, 'scene', 'physics'); await shot(p, 'f1'); await act(p, 'pause'); await act(p, 'next'); assert.equal(await steps(p), 'part'); await act(p, 'next'); assert.equal(await steps(p), 'open'); await shot(p, 'f2');
      await act(p, 'end'); await act(p, 'sheet'); await shot(p, 'f3');
    },
    async 'Ansicht ohne Speicher sagt es ehrlich'() {
      const p = await open(1100, 780); await p.evaluate(() => { IDBFactory.prototype.open = () => { throw new DOMException('x', 'SecurityError'); }; }); await act(p, 'math'); await act(p, 'end'); await act(p, 'keep'); await act(p, 'keepsave'); await p.waitForFunction(() => /nichts speichern/.test(document.getElementById('keepnote').textContent));
    },
    async 'Handy: Startseite und Knöpfe passen'() {
      const p = await open(393, 700); await p.locator('#start').evaluate(e => { e.scrollTop = 9999; }); await shot(p, 'h1'); await act(p, 'scene', 'biology'); await shot(p, 'h2'); await act(p, 'edit'); await shot(p, 'h3');
      assert.ok(await p.evaluate(() => [...document.querySelectorAll('#prep button')].filter(b => b.offsetParent && !b.closest('.tools')).every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; })));
    }
  };
  await Promise.all(Object.entries(tests).map(async ([n, f]) => { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { bad++; console.log('FEHLER ' + n + '\n   ' + e.message.split('\n').slice(0, 8).join('\n   ')); } }));
  if (errors.length) { bad++; console.log('FEHLER ' + errors.join('\n')); }
  await browser.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
