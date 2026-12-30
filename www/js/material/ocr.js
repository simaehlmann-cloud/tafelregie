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
  /* Zierränder, Punktreihen und Rahmen übermalen, bevor Tesseract sie als Wörter liest.
     Zierrand: mindestens acht fast gleich große Formen in fast gleichem Abstand. So sieht Schrift nie aus. Rahmen und Tabellenlinien: sehr große, dünne Formen.
     dark: 1 je dunklem Punkt. Ergebnis: 1 je Punkt, der weg soll. */
  function ornaments(dark, W, H) {
    const id = new Int32Array(W * H), stack = new Int32Array(W * H), parts = [null];
    for (let s = 0; s < id.length; s++) {
      if (!dark[s] || id[s]) continue;
      const n = parts.length; let top = 0, area = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; stack[top++] = s; id[s] = n;
      while (top) {
        const o = stack[--top], x = o % W, y = (o - x) / W; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) { const q = j * W + i; if (dark[q] && !id[q]) { id[q] = n; stack[top++] = q; } }
      }
      const w = x1 - x0 + 1, h = y1 - y0 + 1; parts.push({ n, area, w, h, x: x0 + w / 2, y: y0 + h / 2, x0, y0, bad: (w > W * 0.35 || h > H * 0.35) && area < w * h * 0.12 });
    }
    const most = Math.max(W, H) * 0.06, small = parts.filter(p => p && p.area > 8 && p.w < most && p.h < most), G = 48, grid = new Map();
    for (const p of small) { const k = (p.x / G | 0) + ',' + (p.y / G | 0); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
    const like = (a, b, t) => Math.abs(a - b) <= Math.max(1.5, Math.max(a, b) * t), bands = [];
    for (const [along, across, size] of [['x', 'y', 'h'], ['y', 'x', 'w']]) {
      const after = p => { // nächste gleiche Form in Laufrichtung
        const reach = Math.max(p.w, p.h) * 5, cx = p.x / G | 0, cy = p.y / G | 0, r = Math.ceil(reach / G); let best = null;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) for (const q of grid.get((cx + i) + ',' + (cy + j)) || []) { const d = q[along] - p[along]; if (d > 1 && d < reach && (!best || d < best[along] - p[along]) && Math.abs(q[across] - p[across]) < p[size] * 0.35 && like(p.w, q.w, 0.25) && like(p.h, q.h, 0.25) && like(p.area, q.area, 0.3)) best = q; }
        return best;
      };
      const next = new Map(small.map(p => [p, after(p)])), used = new Set();
      for (const start of [...small].sort((a, b) => a[along] - b[along])) {
        if (used.has(start)) continue;
        const chain = [start]; used.add(start); let step = 0;
        for (let q = next.get(start); q && !used.has(q); q = next.get(q)) { const d = q[along] - chain[chain.length - 1][along]; if (step && !like(d, step, 0.18)) break; step = step ? step * 0.7 + d * 0.3 : d; used.add(q); chain.push(q); }
        if (chain.length < 8) continue;
        for (const p of chain) p.bad = true;
        const a = chain[0], z = chain[chain.length - 1]; bands.push({ along, across, a, z, half: a[size] * 0.8, step });
      }
    }
    // Zwischen und neben den gefundenen Stücken: zusammengewachsene oder abweichende Formen auf derselben Linie, etwa an den Ecken
    for (const b of bands) for (const p of parts) if (p && !p.bad && p.area > 4) {
      const v = p[b.along], len = b.z[b.along] - b.a[b.along], at = b.a[b.across] + (b.z[b.across] - b.a[b.across]) * (v - b.a[b.along]) / len, other = b.along === 'x' ? p.h : p.w, long = len > (b.along === 'x' ? W : H) * 0.25, room = b.step * (long ? 3 : 2);
      if (v > b.a[b.along] - room && v < b.z[b.along] + room && other < b.half * 2.4 && Math.abs(p[b.across] - at) < b.half * 0.7) p.bad = true;
    }
    return id.map(n => n && parts[n].bad ? 1 : 0);
  }
  function tidy(c) {
    const x = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, pic = x.getImageData(0, 0, W, H), a = pic.data, dark = new Uint8Array(W * H);
    for (let o = 0; o < dark.length; o++) dark[o] = a[o * 4] * 77 + a[o * 4 + 1] * 151 + a[o * 4 + 2] * 28 < 160 * 256 ? 1 : 0;
    const bad = ornaments(dark, W, H); let n = 0;
    // Den hellen Saum gleich mit übermalen
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) if (bad[y * W + i]) { n++; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let k = Math.max(0, i - 1); k <= Math.min(W - 1, i + 1); k++) { const o = j * W + k; if (!dark[o] || bad[o]) a[o * 4] = a[o * 4 + 1] = a[o * 4 + 2] = 255; } }
    if (n) x.putImageData(pic, 0, 0);
  }
  function stop() { if (running) { running.worker.terminate(); URL.revokeObjectURL(running.url); clearTimeout(running.timer); const r = running; running = null; r.no(new Error('stopped')); } }
  async function read(canvas) {
    stop();
    const { image: I } = window.TR, k = Math.min(3, Math.max(1, 1400 / Math.max(canvas.width, canvas.height))), c = I.canvas(canvas.width * k, canvas.height * k);
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    const w = c.width, h = c.height, clean = I.contrast(c); tidy(clean); const blob = await new Promise(ok => clean.toBlob(ok, 'image/png'));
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
  window.TR.ocr = { read, stop, parse, ornaments };
})();
