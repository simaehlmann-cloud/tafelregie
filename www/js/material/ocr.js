/* Texterkennung mit Tesseract, vollständig auf dem Gerät. Bekommt nur die bereinigte Arbeitskopie, nie Originale.
   Jede Erkennung läuft in einem eigenen Worker, der danach beendet wird. Damit ist auch sein Speicher weg. */
(function () {
  'use strict';
  let loading = null, running = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); });
  const load = () => loading || (loading = Promise.all(['kern', 'deutsch', 'englisch'].map(f => script(`vendor/tesseract/${f}.js`))).catch(e => { loading = null; throw e; }));
  // Läuft im Worker
  function job() {
    self.onmessage = async e => {
      try {
        const { wasm, langs, image } = e.data, bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
        const M = await self.TesseractCore({ wasmBinary: bytes(wasm), print() {}, printErr() {} });
        for (const [k, v] of Object.entries(langs)) M.FS.writeFile(`/${k}.traineddata`, bytes(v));
        const api = new M.TessBaseAPI();
        if (api.Init('/', Object.keys(langs).join('+'), 1)) throw new Error('init');
        M.FS.writeFile('/input', new Uint8Array(image));
        api.SetPageSegMode(3);
        if (api.SetImageFile(1, 0) === 1) throw new Error('image');
        api.Recognize(null);
        self.postMessage({ tsv: api.GetTSVText(0) });
      } catch (err) { self.postMessage({ error: String(err && err.message || err) }); }
    };
  }
  /* TSV von Tesseract → { words: [{ text, rect, line }], text }. Rechtecke relativ zum Bild, 0 bis 1. 
     Zeichnungen, Kästchen und Zierränder liest Tesseract gern als kurze, unsichere oder unpassend große „Wörter“. Die fallen weg. */
  function parse(tsv, w, h) {
    const words = [], paras = [], found = []; let last = '';
    for (const row of String(tsv).split('\n')) {
      const c = row.split('\t'); if (c[0] !== '5' || c.length < 12) continue;
      const text = c[11].trim(), conf = +c[10], [x, y, bw, bh] = c.slice(6, 10).map(Number);
      if (text && bw >= 2 && bh >= 2) found.push({ c, text, conf, x, y, bw, bh });
    }
    const sure = found.filter(k => k.conf >= 70 && /[\p{L}\p{N}]{2}/u.test(k.text)).map(k => k.bh).sort((a, b) => a - b), usual = sure[sure.length >> 1] || Infinity;
    for (const { c, text, conf, x, y, bw, bh } of found) {
      const n = [...text].length, sign = !/[\p{L}\p{N}]/u.test(text), wide = bw / (bh * n);
      if (conf < (sign ? 60 : /^\P{L}?\p{L}{4,}\P{L}?$/u.test(text) ? 30 : 50) || bh > usual * 4 || (!sign && (wide > 1.6 || (n > 2 && wide < 0.15)))) continue;
      const para = c[2] + '.' + c[3], line = para + '.' + c[4];
      if (para !== last) { paras.push([]); last = para; }
      paras[paras.length - 1].push(text); if (sign) continue;
      const px = Math.max(bh * 0.12, w * 0.003 - bw / 2), py = Math.max(bh * 0.12, h * 0.003 - bh / 2), x0 = Math.max(0, x - px), y0 = Math.max(0, y - py), x1 = Math.min(w, x + bw + px), y1 = Math.min(h, y + bh + py);
      words.push({ text, line, rect: [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h] });
    }
    return { words, text: paras.map(p => p.join(' ')).join('\n') };
  }
  function stop() { if (running) { running.worker.terminate(); URL.revokeObjectURL(running.url); clearTimeout(running.timer); const r = running; running = null; r.no(new Error('stopped')); } }
  async function read(canvas) {
    stop();
    const { image: I } = window.TR, k = Math.min(3, Math.max(1, 1400 / Math.max(canvas.width, canvas.height))), c = I.canvas(canvas.width * k, canvas.height * k);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    const w = c.width, h = c.height, clean = I.contrast(c), blob = await new Promise(ok => clean.toBlob(ok, 'image/png'));
    I.wipe(c); I.wipe(clean);
    if (!blob) throw new Error('image');
    const image = await blob.arrayBuffer(); await load();
    const { kern, deu, eng } = window.TR.ocrData;
    stop();
    const tsv = await new Promise((ok, no) => {
      const url = URL.createObjectURL(new Blob([kern.js, `\n(${job})();`], { type: 'text/javascript' }));
      let worker; try { worker = new Worker(url); } catch (e) { URL.revokeObjectURL(url); return no(e); }
      const end = f => v => { if (!running || running.worker !== worker) return; running.worker.terminate(); URL.revokeObjectURL(url); clearTimeout(running.timer); running = null; f(v); };
      running = { worker, url, no, timer: setTimeout(() => end(no)(new Error('timeout')), 120000) };
      worker.onmessage = e => e.data.error ? end(no)(new Error(e.data.error)) : end(ok)(e.data.tsv);
      worker.onerror = e => { e.preventDefault(); end(no)(new Error('worker')); };
      worker.postMessage({ wasm: kern.wasm, langs: { deu, eng }, image }, [image]);
    });
    return parse(tsv, w, h);
  }
  window.TR.ocr = { read, stop, parse };
})();
