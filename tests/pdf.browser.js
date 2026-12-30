// PDF-Import, Arbeitsblatt und Lösung: node tests/pdf.browser.js [Ordner für Bildschirmfotos und PDFs]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), assert = require('node:assert/strict');
const url = require('./server'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'tafel-')), mat = f => path.join(__dirname, 'material', f);
fs.mkdirSync(out, { recursive: true });
let ok = 0, bad = 0;
(async () => {
  const browser = await chromium.launch(), errors = [], net = [];
  async function open(w, h) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', acceptDownloads: true }), p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    ctx.on('request', r => { if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(url).origin) net.push(r.url()); });
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url); await p.evaluate(() => { const o = window.TR.editor, r = window.TR.render, c = r.classView; r.classView = (a, s) => { window.__last = s; return c(a, s); }; }); return p;
  }
  // Knöpfe unter „Mehr“ erst aufklappen
  const act = async (p, a, v) => { const q = `[data-a=${a}]${v !== undefined ? `[data-v="${v}"]` : ''}`; if (!await p.locator(q + ':visible').count() && await p.locator('#more[hidden]').count() && await p.locator('#more ' + q).count() && await p.locator('#moretools').isVisible()) await p.locator('#moretools').click(); await p.locator(q + ':visible').first().click(); };
  const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png') });
  const save = async (p, n) => { const [d] = await Promise.all([p.waitForEvent('download'), act(p, 'sheetsave')]); const f = path.join(out, n); await d.saveAs(f); return { name: d.suggestedFilename(), bytes: fs.readFileSync(f) }; };
  const drag = async (p, sel, a, b, c, d) => { const r = await p.locator(sel).boundingBox(); await p.mouse.move(r.x + r.width * a, r.y + r.height * b); await p.mouse.down(); await p.mouse.move(r.x + r.width * c, r.y + r.height * d, { steps: 4 }); await p.mouse.up(); };
  const dark = (p, sel) => p.evaluate(s => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 90) n++; return n / (d.length / 4); }, sel);
  // Nur Seitenbilder: keine Schrift, kein Text, keine Metadaten, keine Anhänge
  const flat = b => { const s = b.toString('latin1'); assert.ok(s.startsWith('%PDF-1.4')); assert.ok(!/\/(Font|Info|Metadata|Annots|EmbeddedFile|Author|Title|ToUnicode)\b/.test(s)); };
  const tests = {
    async 'Zwei Seiten aus einem PDF werden A und B'() {
      const p = await open(1100, 780); await act(p, 'compare'); await p.setInputFiles('#pdffile', mat('drei-seiten.pdf'));
      await p.waitForFunction(() => document.querySelectorAll('#pages canvas').length === 3); await act(p, 'page', 3); await act(p, 'page', 1); await shot(p, 'p1-auswahl'); await act(p, 'pdfuse');
      await p.waitForSelector('#edB:visible'); await p.waitForTimeout(200); await shot(p, 'p2-uebernommen'); assert.ok(await dark(p, '#edA') > 0.002);
      await act(p, 'toMask'); await drag(p, '#edA', 0.35, 0.2, 0.6, 0.25); await drag(p, '#edB', 0.35, 0.2, 0.6, 0.25); await act(p, 'sheet'); await shot(p, 'p3-blatt'); const f = await save(p, 'vergleich.pdf'); flat(f.bytes);
      assert.ok(!f.bytes.includes('Geheim')); assert.equal(f.name, 'Arbeitsblatt.pdf');
    },
    async 'Eine Seite für „Etwas verdecken“, eingescanntes Fax-PDF, Rückgängig nach Ersetzen'() {
      const p = await open(393, 700); await act(p, 'cover1'); await shot(p, 'p4-handy-leer'); await p.setInputFiles('#pdffile', mat('scan-fax.pdf'));
      await p.waitForSelector('#teach:visible'); await act(p, 'photoedit'); await p.waitForTimeout(200); await shot(p, 'p5-fax'); assert.ok(await dark(p, '#edA') > 0.03, 'Scan ist leer');
      await act(p, 'replace'); await p.waitForSelector('.add:visible'); await act(p, 'undo'); await p.waitForSelector('#edA:visible');
      await act(p, 'replace'); await p.setInputFiles('#pdffile', mat('drei-seiten.pdf')); await p.waitForFunction(() => document.querySelectorAll('#pages canvas').length >= 2); await shot(p, 'p6-handy-auswahl'); await act(p, 'page', 2); await p.waitForSelector('#edA:visible');
    },
    async 'Mehrere PDF-Seiten als Fotos einer Stunde, Abbrechen'() {
      const p = await open(393, 700), pages = () => p.waitForFunction(() => document.querySelectorAll('#pages canvas').length >= 2); await act(p, 'cover1pdf'); await p.setInputFiles('#pdffile', mat('drei-seiten.pdf')); await pages();
      await act(p, 'page', 3); await act(p, 'page', 1); assert.deepEqual(await p.locator('#pages button').evaluateAll(l => l.map(k => k.dataset.mark)), ['2', '', '1']); await act(p, 'pdfuse'); await p.waitForFunction(() => document.getElementById('decknow').textContent === '1 / 2'); assert.ok(!await p.locator('#pdfdlg').isVisible()); await shot(p, 'p7-seiten');
      await act(p, 'newphoto'); await act(p, 'addphoto', 'pickpdf'); await p.setInputFiles('#pdffile', mat('drei-seiten.pdf')); await pages(); await act(p, 'pdfclose'); assert.equal(await p.locator('#decknow').textContent(), '1 / 2');
    },
    async 'Gesperrte und kaputte PDFs werden gemeldet, danach geht es weiter'() {
      const p = await open(1100, 780); await act(p, 'compare'); const toast = () => p.waitForFunction(() => document.getElementById('toast').textContent).then(h => h.jsonValue());
      await p.setInputFiles('#pdffile', mat('gesperrt.pdf')); assert.match(await toast(), /Passwort/); await p.evaluate(() => { document.getElementById('toast').textContent = ''; });
      await p.setInputFiles('#pdffile', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('kein pdf') }); assert.match(await toast(), /nicht öffnen/); assert.ok(await p.locator('.add:visible').count());
    },
    async 'Arbeitsblatt zum Lückentext: Antworten fehlen, Wortbank nur auf Wunsch, Lösung getrennt'() {
      const p = await open(1100, 780); await act(p, 'cloze'); await p.fill('#text', 'Bei der Fotosynthese entstehen aus Kohlenstoffdioxid und Wasser mithilfe von Licht Glucose und Sauerstoff. '.repeat(1) + '\n\n' + 'Ein weiterer Satz ohne Lücke steht hier. '.repeat(40)); await act(p, 'togaps');
      const w = t => p.locator('#words [data-w]', { hasText: new RegExp('^' + t + '$') }).first(); for (const t of ['Fotosynthese', 'Kohlenstoffdioxid', 'Glucose', 'Sauerstoff']) await w(t).click();
      // Mitschreiben, welcher Text wirklich gezeichnet wird
      await p.evaluate(() => { const f = CanvasRenderingContext2D.prototype.fillText; window.__txt = []; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.__txt.push(String(s)); return f.call(this, s, ...a); }; });
      const drawn = () => p.evaluate(() => window.__txt.splice(0).join(' ')); await drawn(); await act(p, 'sheet'); let d = await drawn(); await shot(p, 'p7-luecken');
      for (const t of ['Fotosynthese', 'Glucose', 'Sauerstoff', 'Kohlenstoffdioxid']) assert.ok(!d.includes(t), t); assert.ok(d.includes('entstehen')); const f = await save(p, 'luecken.pdf'); flat(f.bytes); assert.match(f.bytes.toString('latin1'), /\/Count 2/);
      await act(p, 'sheetbank'); d = await drawn(); assert.ok(d.includes('Fotosynthese · Glucose · Kohlenstoffdioxid · Sauerstoff')); await save(p, 'wortbank.pdf');
      await act(p, 'sheetkind', 1); d = await drawn(); assert.ok(d.includes('Glucose') && !d.includes(' · ')); const l = await save(p, 'loesung.pdf'); assert.equal(l.name, 'Loesung.pdf'); await act(p, 'closedlg');
      await act(p, 'clozeteach'); assert.ok(await p.evaluate(() => window.__last.bank.length === 4)); await shot(p, 'p8-wortbank'); await act(p, 'bank'); assert.equal(await p.evaluate(() => window.__last.bank), null);
    },
    async 'Verdecktes ist im Arbeitsblatt weiß, in der Lösung sichtbar'() {
      const p = await open(1100, 780), r = await p.evaluate(() => {
        const T = window.TR, i = T.image.canvas(800, 600), x = i.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 600); x.fillStyle = '#f00'; x.fillRect(80, 60, 320, 60);
        const o = { kind: 'cover', slots: { A: { image: i } }, masks: [{ slot: 'A', step: 1, rect: [0.1, 0.1, 0.4, 0.1] }], prompt: 'Test', labels: { name: 'N', date: 'D', solution: 'L', bank: 'W' } };
        const red = s => { const c = T.blatt.sheet({ ...o, solution: s })[0].canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] - d[k + 1] > 12) n++; return n; }; return [red(false), red(true)];
      }); assert.equal(r[0], 0); assert.ok(r[1] > 10000);
    },
    async 'Mathe: Arbeitsblatt aus dem Abschluss'() {
      const p = await open(393, 700); await act(p, 'math'); await act(p, 'end'); await shot(p, 'p9-ende'); await act(p, 'sheet'); await shot(p, 'p10-handy-blatt'); flat((await save(p, 'mathe.pdf')).bytes); await act(p, 'sheetkind', 1); await save(p, 'mathe-loesung.pdf');
      assert.ok(await p.evaluate(() => [...document.querySelectorAll('dialog[open] button')].every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight; })));
    }
  };
  await Promise.all(Object.entries(tests).map(async ([n, f]) => { try { await f(); ok++; console.log('ok   ' + n); } catch (e) { bad++; console.log('FEHLER ' + n + '\n   ' + e.message.split('\n').slice(0, 8).join('\n   ')); } }));
  try { assert.deepEqual(net, []); assert.deepEqual(errors, []); ok++; console.log('ok   Keine Netzzugriffe, keine Fehler'); } catch (e) { bad++; console.log('FEHLER ' + JSON.stringify([net, errors])); }
  await browser.close(); console.log(`\n${ok} bestanden, ${bad} fehlgeschlagen`); process.exit(bad ? 1 : 0);
})();
