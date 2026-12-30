/* Läuft nur im Probebau: tools/ios-simulator.sh hängt dieses Skript an die Kopie der App im Simulator an.
   Es prüft in der echten iOS-Web-Ansicht, worauf Zeigewerk angewiesen ist, und legt das Ergebnis im lokalen Speicher ab. */
(function () {
  'use strict';
  const out = {}, call = (name, args) => new Promise((ok, no) => window.cordova.exec(ok, no, 'TafelRegieDisplay', name, args));
  const step = async (name, job, limit = 20000) => {
    try { const r = await Promise.race([job(), new Promise((_, no) => setTimeout(() => no(new Error('keine Antwort')), limit))]); out[name] = r === undefined ? 'ok' : r ? 'ok ' + (r === true ? '' : r) : 'FEHLER'; } catch (e) { out[name] = 'FEHLER ' + (e && e.message || e); }
    localStorage.setItem('selbsttest', JSON.stringify(out));
  };
  const errors = [];
  window.addEventListener('error', e => errors.push(e.message));
  window.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
  document.addEventListener('deviceready', async () => {
    await step('Adresse', () => location.href);
    await step('Startzeit', () => Math.round(performance.now()) + ' ms');
    await step('Oberfläche', () => document.getElementById('start').innerText.length > 100);
    await step('WebCrypto', async () => {
      const key = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), 'AES-GCM', false, ['encrypt', 'decrypt']), iv = crypto.getRandomValues(new Uint8Array(12));
      const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array([1, 2, 3]));
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, box)).join() === '1,2,3';
    });
    await step('Schlüsselbund', async () => {
      const a = await call('key', [true]), b = await call('key', [false]);
      return a.startsWith('new:') && b === 'ok:' + a.slice(4) && atob(a.slice(4)).length === 32;
    });
    await step('Stunde verschlüsseln', async () => {
      const V = window.TR.vault, k = await V.key(null, false), box = await V.seal(k, { a: 'Test' }, 'x');
      return (await V.unseal(k, box, 'x')).a === 'Test';
    });
    await step('Datenbank', async () => Array.isArray(await window.TR.store.list()));
    await step('PDF teilen', () => navigator.canShare({ files: [new File(['%PDF-1.4'], 'Test.pdf', { type: 'application/pdf' })] }));
    await step('PDF öffnen', async () => {
      const bytes = window.TR.makePdf([{ jpeg: Uint8Array.from(atob(window.TR.image.canvas(40, 40).toDataURL('image/jpeg').split(',')[1]), c => c.charCodeAt(0)), w: 40, h: 40, landscape: false }]);
      const doc = await window.TR.pdf.open(new File([bytes], 'Test.pdf')); const page = await doc.render(1, 200); doc.close();
      return doc.pages + ' Seite, ' + page.width + ' x ' + page.height;
    });
    // Große und kleine Schrift wie auf einem abfotografierten Blatt. Jedes Wort muss an seiner Stelle liegen.
    await step('Text erkennen', async () => {
      const c = window.TR.image.canvas(1200, 1600), x = c.getContext('2d'), begin = performance.now();
      x.fillStyle = '#fff'; x.fillRect(0, 0, 1200, 1600); x.fillStyle = '#111';
      const lines = [['Vokabeln', 64, 200], ['Hund Katze Vogel', 40, 500], ['der kleine Garten', 22, 900]];
      for (const [text, size, y] of lines) { x.font = `${size}px Helvetica`; x.fillText(text, 100, y); }
      const { words } = await window.TR.ocr.read(c), missing = [];
      for (const [text, , y] of lines) for (const w of text.split(' ')) if (!words.some(k => k.text === w && Math.abs((k.rect[1] + k.rect[3]) * 1600 - y) < 25)) missing.push(w);
      if (missing.length) throw new Error('fehlt: ' + missing.join(', ') + ' | gelesen: ' + words.map(k => k.text).join(' '));
      return words.length + ' Wörter in ' + Math.round(performance.now() - begin) + ' ms';
    }, 90000);
    // Gekauft wird hier nichts. Geprüft wird nur, dass StoreKit antwortet und ohne Kauf nichts freigeschaltet ist.
    await step('Kaufstand', async () => {
      const s = await new Promise((ok, no) => window.ZeigewerkKauf.watch(ok, no)); if (s.state !== 'none' || window.TR.shop.owned) throw new Error(JSON.stringify(s));
      return s.state + ', Preis: ' + await new Promise(ok => window.ZeigewerkKauf.price(ok, ok));
    }, 40000);
    await step('Zweitanzeige anmelden', async () => { window.TafelRegieDisplay.connect(() => {}); await call('neutral', [1]); await call('close', []); });
    await step('Skriptfehler', () => { if (errors.length) throw new Error(errors.join(' | ')); });
    await step('fertig', () => true);
  });
})();
