/* Bilder laden und bereinigen. Alles bleibt im Arbeitsspeicher. */
(function () {
  'use strict';
  const MAX = 2000;
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  // Bilddatei → neue Leinwand. Dateiname, Aufnahmeort und andere Metadaten werden nicht übernommen.
  function fromSource(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const c = canvas(img.naturalWidth * k, img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        img.src = '';
        resolve(c);
      };
      img.onerror = () => reject(new Error('image'));
      img.src = src;
    });
  }
  async function fromFile(file) {
    const url = URL.createObjectURL(file);
    try { return await fromSource(url); } finally { URL.revokeObjectURL(url); }
  }
  function rotate(src) {
    const c = canvas(src.height, src.width), x = c.getContext('2d');
    x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0);
    return c;
  }
  /* Unterrichtskopie: neues Bild nur aus dem Ausschnitt, Schwärzungen ersetzen die Pixel.
     Die Schwärzung wird nach außen auf ganze Pixel gerundet, damit kein Rand durchscheint. */
  function bake(src, crop, redactions) {
    const sx = Math.round(crop[0] * src.width), sy = Math.round(crop[1] * src.height);
    const c = canvas(crop[2] * src.width, crop[3] * src.height), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(src, -sx, -sy);
    x.fillStyle = '#000';
    for (const r of redactions) {
      const x0 = Math.floor(r[0] * src.width) - sx - 1, y0 = Math.floor(r[1] * src.height) - sy - 1;
      const x1 = Math.ceil((r[0] + r[2]) * src.width) - sx + 1, y1 = Math.ceil((r[1] + r[3]) * src.height) - sy + 1;
      x.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    return c;
  }
  // Schräg fotografiertes Blatt gerade ziehen. quad: vier Ecken relativ zum Bild, siehe lesson.quadMap
  function warp(src, quad) {
    const W = src.width, H = src.height, p = quad.map(([x, y]) => [x * W, y * H]), len = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
    let w = Math.max(len(0, 1), len(2, 3)), h = Math.max(len(0, 2), len(1, 3)); const k = Math.min(1, MAX / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    const out = canvas(w, h), ox = out.getContext('2d'), to = ox.createImageData(w, h), a = src.getContext('2d').getImageData(0, 0, W, H).data, b = to.data;
    const m = window.TR.lesson.quadMap(p).m;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h, q = m[6] * u + m[7] * v + 1;
      const fx = Math.min(W - 1, Math.max(0, (m[0] * u + m[1] * v + m[2]) / q - 0.5)), fy = Math.min(H - 1, Math.max(0, (m[3] * u + m[4] * v + m[5]) / q - 0.5));
      const x0 = fx | 0, y0 = fy | 0, dx = fx - x0, dy = fy - y0, i = (y0 * W + x0) * 4, r = x0 + 1 < W ? 4 : 0, d = y0 + 1 < H ? W * 4 : 0;
      for (let c = 0; c < 3; c++) b[o + c] = (a[i + c] * (1 - dx) + a[i + r + c] * dx) * (1 - dy) + (a[i + d + c] * (1 - dx) + a[i + d + r + c] * dx) * dy;
      b[o + 3] = 255;
    }
    ox.putImageData(to, 0, 0);
    return out;
  }
  /* Papier heller, Schrift dunkler: Jeder Punkt wird mit der Helligkeit des Papiers in seiner Umgebung verglichen.
     So verschwinden auch Schatten. Farben bleiben erhalten. */
  function contrast(src) {
    const W = src.width, H = src.height, sw = Math.max(1, Math.round(W / 24)), sh = Math.max(1, Math.round(H / 24));
    const out = canvas(W, H), ox = out.getContext('2d', { willReadFrequently: true }); ox.fillStyle = '#fff'; ox.fillRect(0, 0, W, H); ox.drawImage(src, 0, 0);
    const pic = ox.getImageData(0, 0, W, H), a = pic.data, cell = new Float32Array(sw * sh), hist = new Uint16Array(256);
    // Papierhelligkeit je Kästchen: fast hellster Wert, einzelne Glanzpunkte zählen nicht
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
      const x0 = Math.floor(i * W / sw), x1 = Math.max(x0 + 1, Math.floor((i + 1) * W / sw)), y0 = Math.floor(j * H / sh), y1 = Math.max(y0 + 1, Math.floor((j + 1) * H / sh)); let n = 0; hist.fill(0);
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const o = (y * W + x) * 4; hist[(a[o] * 77 + a[o + 1] * 151 + a[o + 2] * 28) >> 8]++; n++; }
      let v = 255, seen = 0; while (v > 0 && (seen += hist[v]) < n * 0.1) v--; cell[j * sw + i] = v;
    }
    // Größte Helligkeit der Nachbarn, dann glätten: überbrückt dicke Schrift und kleine Flächen
    const pass = (from, f, r) => { const to = new Float32Array(from.length); for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { let s = 0, n = 0; for (let v = Math.max(0, j - r); v <= Math.min(sh - 1, j + r); v++) for (let u = Math.max(0, i - r); u <= Math.min(sw - 1, i + r); u++) { const k = from[v * sw + u]; s = f ? Math.max(s, k) : s + k; n++; } to[j * sw + i] = f ? s : s / n; } return to; };
    const paper = pass(pass(cell, true, 1), false, 2);
    // Dunkler Tisch neben dem Blatt soll dunkel bleiben und nicht grell werden
    const floor = Math.max(70, 0.6 * [...paper].sort((p, q) => p - q)[Math.floor(paper.length * 0.95)]);
    for (let y = 0; y < H; y++) {
      const gy = Math.min(sh - 1, Math.max(0, (y + 0.5) * sh / H - 0.5)), j = gy | 0, dy = gy - j, d = j + 1 < sh ? sw : 0;
      for (let x = 0; x < W; x++) {
        const gx = Math.min(sw - 1, Math.max(0, (x + 0.5) * sw / W - 0.5)), i = gx | 0, dx = gx - i, r = i + 1 < sw ? 1 : 0, k = j * sw + i, o = (y * W + x) * 4;
        const bg = Math.max(floor, (paper[k] * (1 - dx) + paper[k + r] * dx) * (1 - dy) + (paper[k + d] * (1 - dx) + paper[k + d + r] * dx) * dy);
        for (let c = 0; c < 3; c++) a[o + c] = (a[o + c] / bg - 0.22) / 0.7 * 255; // Uint8Clamped begrenzt selbst
      }
    }
    ox.putImageData(pic, 0, 0);
    return out;
  }
  // Eine Spalte in ihre Zeilen teilen → Rechtecke, zusammen genau so groß wie rect. null, wenn sich keine Zeilen finden
  function lines(src, rect) {
    const w = rect[2] * src.width, h = rect[3] * src.height, k = Math.min(1, 500 / w, 1800 / h), c = canvas(Math.max(8, w * k), Math.max(8, h * k)), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, rect[0] * src.width, rect[1] * src.height, w, h, 0, 0, c.width, c.height);
    const W = c.width, H = c.height, clean = contrast(c), a = clean.getContext('2d').getImageData(0, 0, W, H).data, map = new Uint8Array(W * H), dark = (i, j) => j >= 0 && j < H ? map[j * W + i] : 0;
    for (let o = 0; o < map.length; o++) map[o] = a[o * 4] * 77 + a[o * 4 + 1] * 151 + a[o * 4 + 2] * 28 < 150 * 256 ? 1 : 0;
    wipe(c); wipe(clean);
    // Senkrechte Linien am Spaltenrand auslassen
    const cols = []; for (let i = 0; i < W; i++) { let n = 0; for (let j = 0; j < H; j++) if (dark(i, j)) n++; if (n < H * 0.6) cols.push(i); }
    if (cols.length < W * 0.3) return null;
    // Schiefe Fotos: die Neigung suchen, bei der sich Schrift und Lücken am deutlichsten trennen
    const ink = (slope, every) => { const out = new Float32Array(H); let n = 0; for (let q = 0; q < cols.length; q += every) { const i = cols[q], d = Math.round(slope * (i - W / 2)); n++; for (let j = 0; j < H; j++) out[j] += dark(i, j + d); } return Array.from(out, v => v / n); };
    let slope = 0, best = -1; for (let s = -12; s <= 12; s++) { const v = ink(s * 0.005, 3).reduce((sum, k) => sum + k * k, 0) * (1 - Math.abs(s) * 0.002); if (v > best) { best = v; slope = s * 0.005; } }
    const at = window.TR.lesson.rows(ink(slope, 1));
    return at && at.slice(1).map((v, i) => [rect[0], rect[1] + at[i] * rect[3], rect[2], (v - at[i]) * rect[3]]);
  }
  const wipe = c => { if (c) { c.width = 1; c.height = 1; } };
  window.TR.image = { lines, canvas, fromSource, fromFile, rotate, bake, warp, contrast, wipe };
})();
