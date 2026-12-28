/* PDF-Seiten lokal in Bilder umwandeln. Danach gilt derselbe Weg wie für Fotos: Von der PDF-Datei bleibt nur das sichtbare Seitenbild,
   keine Textebene, kein Dateiname, kein Anhang. pdf.js wird erst beim ersten PDF geladen. */
(function () {
  'use strict';
  const LIMIT = 80 * 1024 * 1024; let loading = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('pdf')); document.head.append(s); });
  const load = () => loading || (loading = Promise.all([script('vendor/pdfjs/pdf.js'), script('vendor/pdfjs/daten.js')]).catch(e => { loading = null; throw e; }));
  // Ersetzt das Nachladen aus dem Netz: Schriften und Dekoder liegen in der App
  class LocalData {
    async fetch({ filename }) {
      const b = window.TR.pdfData[filename];
      if (!b) throw new Error('nicht enthalten: ' + filename);
      return Uint8Array.from(atob(b), c => c.charCodeAt(0));
    }
  }
  async function open(file) {
    if (file.size > LIMIT) throw new Error('big');
    await load();
    const task = window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: LocalData, useWorkerFetch: false,
      cMapUrl: 'lokal/', standardFontDataUrl: 'lokal/', wasmUrl: 'lokal/', enableXfa: false, stopAtErrors: false, verbosity: 0 });
    let doc;
    try { doc = await task.promise; } catch (e) { task.destroy(); throw new Error(e && e.name === 'PasswordException' ? 'locked' : 'pdf'); }
    let queue = Promise.resolve();
    // Immer nur eine Seite gleichzeitig zeichnen, sonst wird es auf Handys eng.
    const render = (n, longSide) => (queue = queue.catch(() => {}).then(async () => {
      const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: longSide / Math.max(v.width, v.height) });
      const canvas = window.TR.image.canvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport, background: '#ffffff' }).promise;
      page.cleanup();
      return canvas;
    }));
    return { pages: doc.numPages, render, close: () => task.destroy() };
  }
  window.TR.pdf = { open };
})();
