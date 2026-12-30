// Zusammenspiel mit der Android-Hülle, Cordova und Plugin nachgebildet: node tests/android.browser.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), assert = require('node:assert/strict');
const www = path.join(process.env.WWW || path.join(__dirname, '../www'));
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const shell = `window.__calls=[];window.cordova={platformId:'android'};navigator.app={exitApp:()=>__calls.push('exit')};
window.TafelRegieDisplay={laser(){},connect(){},frame(){},neutral(){},close(){},key(reset,ok,no){const m=localStorage.getItem('__keystore');if(m==='busy')return no('unavailable');if(m==='gone'&&!reset)return no('lost');let k=localStorage.getItem('__key'),neu=!k||reset;if(neu){k=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));localStorage.setItem('__key',k);localStorage.removeItem('__keystore');__calls.push('newkey')}setTimeout(()=>ok((neu?'new:':'ok:')+k),30)},fullscreen(on){__calls.push('full '+on)},forgetPhotos(){__calls.push('forget')},save(n,b,ok){__calls.push('save '+atob(b.slice(0,8)).slice(0,5));ok('ok')}};
addEventListener('load',()=>setTimeout(()=>document.dispatchEvent(new Event('deviceready'))));`;
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 780 }, locale: 'de-DE' }), errors = [];
  await c.route('https://localhost/**', r => { const f = new URL(r.request().url()).pathname; if (f === '/cordova.js') return r.fulfill({ body: shell, contentType: type['.js'] }); const p = path.join(www, f); return fs.existsSync(p) ? r.fulfill({ body: fs.readFileSync(p), contentType: type[path.extname(p)] || 'application/octet-stream' }) : r.fulfill({ status: 404 }); });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text() + m.location().url) && errors.push(m.text()));
  const act = async a => { if (!await p.locator(`[data-a=${a}]:visible`).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(`[data-a=${a}]:visible`).first().click(); }, back = () => p.evaluate(() => { document.dispatchEvent(new Event('backbutton')); }), calls = () => p.evaluate(() => window.__calls.join('|'));
  await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto('https://localhost/index.html'); await p.waitForFunction(() => document.getElementById('textfile').getAttribute('capture') === 'environment');
  // Texterkennung mit der echten Sicherheitsrichtlinie der App
  await act('cloze'); const sheet = await p.evaluate(() => { const c = window.TR.textImage('Der Hund schläft im Garten.', []).image; return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('#textfile', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(sheet, 'base64') }); await p.waitForFunction(() => /Garten/.test(document.getElementById('text').value), null, { timeout: 40000 }); assert.equal(await p.inputValue('#text'), 'Der Hund schläft im Garten.'); await act('home'); await act('discard');
  assert.deepEqual(await p.evaluate(() => ['file', 'camera'].map(k => [document.getElementById(k).hasAttribute('capture'), document.getElementById(k).multiple && k === 'camera'])), [[false, false], [true, false]], 'Mehrfachauswahl ohne, Kamera mit capture');
  await act('cover1cam'); await p.setInputFiles('#camera', path.join(__dirname, '../res/android/symbol.png')); await p.waitForFunction(() => window.__calls.includes('forget')); await act('more'); await back(); assert.ok(!await p.locator('#more').isVisible()); assert.ok(!await p.locator('#enddlg').isVisible()); await act('photoedit');
  await act('full'); assert.equal(await p.evaluate(() => !!document.fullscreenElement), false); await back(); assert.ok(await p.locator('header').isVisible());
  await back(); assert.ok(await p.locator('#enddlg').isVisible()); await back(); assert.ok(!await p.locator('#enddlg').isVisible()); assert.ok(await p.locator('#prep').isVisible());
  await act('home'); await act('discard'); await act('math'); await act('end'); await act('sheet'); await act('sheetsave'); await p.waitForFunction(() => /PDF/.test(document.getElementById('sheetnote').textContent)); assert.match(await calls(), /save %PDF-/);
  await back(); await act('end'); await act('keep'); await act('keepsave'); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent));
  await act('end'); await act('discard'); await p.reload(); await p.waitForSelector('#lessons button'); await back(); assert.doesNotMatch(await calls(), /exit/); assert.match(await p.locator('#toast').textContent(), /noch einmal/);
  await p.waitForTimeout(2700); await back(); assert.doesNotMatch(await calls(), /exit/, 'zu langsam: wieder nur Hinweis');
  // Vorbereitung: Schritt für Schritt zurück, leer ohne Rückfrage
  await act('compare'); await back(); assert.ok(await p.locator('#start').isVisible()); assert.doesNotMatch(await calls(), /exit/);
  await act('cloze'); await p.fill('#text', 'Der Hund schläft.'); await act('togaps'); await back(); assert.ok(await p.locator('#text').isVisible()); await back(); assert.ok(await p.locator('#enddlg').isVisible()); await act('discard');
  await p.waitForTimeout(2600); await back(); await back(); assert.match(await calls(), /exit/);
  // Schlüsselspeicher: vorübergehend gestört erzeugt keinen neuen Schlüssel, endgültig weg nur beim nächsten Speichern
  const mode = v => p.evaluate(v => v ? localStorage.setItem('__keystore', v) : localStorage.removeItem('__keystore'), v), first = () => p.locator('#lessons button').first().textContent(), restart = async () => { await p.reload(); await p.waitForSelector('#lessons button'); }, key = () => p.evaluate(() => localStorage.getItem('__key'));
  const store = async () => { await act('math'); await act('end'); await act('keep'); await act('keepsave'); }, k0 = await key(); assert.equal(await p.evaluate(() => new Promise(r => { const o = indexedDB.open('tafelregie'); o.onsuccess = () => { const q = o.result.transaction('schluessel').objectStore('schluessel').count(); q.onsuccess = () => { o.result.close(); r(q.result); }; }; })), 0, 'Schlüssel liegt nicht neben den Daten');
  await mode('busy'); await restart(); assert.match(await first(), /Gerade nicht lesbar/); await store(); await p.waitForFunction(() => /nicht geklappt/.test(document.getElementById('keepnote').textContent)); assert.equal(await key(), k0);
  await mode(''); await restart(); assert.match(await first(), /^Stunde vom/); assert.equal(await key(), k0);
  await mode('gone'); await restart(); assert.match(await first(), /Nicht mehr lesbar/); assert.equal(await key(), k0); await store(); await p.waitForFunction(() => /gespeichert/.test(document.getElementById('toast').textContent)); assert.notEqual(await key(), k0);
  await restart(); assert.deepEqual(await p.evaluate(() => window.TR.store.list().then(l => l.map(k => k.state))), ['', 'lost']);
  assert.deepEqual(errors, []); console.log('ok   Android-Hülle: Texterkennung, Kamera, Zurück-Taste, PDF, Stunde speichern, Schlüssel'); await b.close();
})().catch(e => { console.log('FEHLER ' + e.message); process.exit(1); });
