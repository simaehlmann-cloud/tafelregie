/* Reine Logik ohne DOM: Flächen, Masken, Schritte und Aufdeckzustand.
   Alle Funktionen geben neue Werte zurück und verändern ihre Eingaben nicht.
   Rechtecke sind [x, y, Breite, Höhe] relativ zum Bild, 0 bis 1, Nullpunkt oben links. */
(function (root) {
  'use strict';
  const MIN = 0.004; // Eine Textzeile auf einem ganzen Blatt ist oft nur 1 % hoch. Gegen versehentliche Striche prüft die Oberfläche die Größe auf dem Schirm
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---------- Geometrie ----------
  function rectFromPoints(ax, ay, bx, by) {
    const x0 = clamp(Math.min(ax, bx), 0, 1), x1 = clamp(Math.max(ax, bx), 0, 1);
    const y0 = clamp(Math.min(ay, by), 0, 1), y1 = clamp(Math.max(ay, by), 0, 1);
    return [x0, y0, x1 - x0, y1 - y0];
  }
  const bigEnough = r => r[2] >= MIN && r[3] >= MIN;
  const moveRect = (r, dx, dy) => [clamp(r[0] + dx, 0, 1 - r[2]), clamp(r[1] + dy, 0, 1 - r[3]), r[2], r[3]];
  // 90° im Uhrzeigersinn, passend zum gedrehten Bild
  const rotateRect = r => [1 - r[1] - r[3], r[0], r[3], r[2]];
  // Rechteck in das Koordinatensystem eines Ausschnitts übertragen. null = liegt außerhalb.
  function cropRect(r, crop) {
    const x0 = clamp((r[0] - crop[0]) / crop[2], 0, 1), x1 = clamp((r[0] + r[2] - crop[0]) / crop[2], 0, 1);
    const y0 = clamp((r[1] - crop[1]) / crop[3], 0, 1), y1 = clamp((r[1] + r[3] - crop[1]) / crop[3], 0, 1);
    const out = [x0, y0, x1 - x0, y1 - y0];
    return bigEnough(out) ? out : null;
  }
  const contains = (r, x, y, pad) => {
    const p = pad || 0;
    return x >= r[0] - p && x <= r[0] + r[2] + p && y >= r[1] - p && y <= r[1] + r[3] + p;
  };

  /* Viereck [oben links, oben rechts, unten links, unten rechts] ↔ Einheitsquadrat (projektive Abbildung).
     to: Punkt im geraden Bild → Punkt im Foto. from: umgekehrt. */
  function quadMap([p0, p1, p3, p2]) {
    const sx = p0[0] - p1[0] + p2[0] - p3[0], sy = p0[1] - p1[1] + p2[1] - p3[1], ax = p1[0] - p2[0], bx = p3[0] - p2[0], ay = p1[1] - p2[1], by = p3[1] - p2[1];
    const det = ax * by - bx * ay, g = (sx * by - bx * sy) / det, h = (ax * sy - sx * ay) / det;
    const m = [p1[0] - p0[0] + g * p1[0], p3[0] - p0[0] + h * p3[0], p0[0], p1[1] - p0[1] + g * p1[1], p3[1] - p0[1] + h * p3[1], p0[1], g, h, 1];
    const [a, b, c, d, e, f] = m, inv = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
    const by3 = k => (x, y) => { const w = k[6] * x + k[7] * y + k[8]; return [(k[0] * x + k[1] * y + k[2]) / w, (k[3] * x + k[4] * y + k[5]) / w]; };
    return { m, to: by3(m), from: by3(inv) };
  }
  // Nach außen gewölbt, nicht verdreht und groß genug
  function goodQuad([a, b, d, c]) {
    const q = [a, b, c, d]; let area = 0;
    for (let i = 0; i < 4; i++) {
      const [p, r, s] = [q[i], q[(i + 1) % 4], q[(i + 2) % 4]];
      if ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0]) < 0.004) return false;
      area += p[0] * r[1] - r[0] * p[1];
    }
    return area / 2 > 0.02;
  }
  // Umschließendes Rechteck einer Fläche im geradegezogenen Bild. null = liegt außerhalb.
  function warpRect(r, quad) {
    const { from } = quadMap(quad), p = [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]]].map(k => from(...k));
    const out = rectFromPoints(Math.min(...p.map(k => k[0])), Math.min(...p.map(k => k[1])), Math.max(...p.map(k => k[0])), Math.max(...p.map(k => k[1])));
    return out.every(Number.isFinite) && bigEnough(out) ? out : null;
  }
  const insetQuad = ([x, y, w, h]) => { const d = 0.08; return [[x + w * d, y + h * d], [x + w * (1 - d), y + h * d], [x + w * d, y + h * (1 - d)], [x + w * (1 - d), y + h * (1 - d)]]; };

  // ---------- Formen ----------
  /* Eine Abdeckung ist ein Rechteck, solange shape fehlt. shape 'round': Ellipse, die rect ausfüllt.
     shape 'free': Vieleck, pts liegen relativ zu rect. So bleiben Verschieben und Größe ändern für alle Formen gleich. */
  const SHAPES = ['rect', 'round', 'free'], ROUND = 48;
  function outline(m) {
    const [x, y, w, h] = m.rect;
    if (m.shape === 'free') return m.pts.map(([a, b]) => [x + a * w, y + b * h]);
    if (m.shape !== 'round') return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    // Knapp außen herum, damit das Vieleck die Ellipse ganz überdeckt
    const k = 0.5 / Math.cos(Math.PI / ROUND);
    return Array.from({ length: ROUND }, (_, i) => { const a = 2 * Math.PI * i / ROUND; return [x + w * (0.5 + k * Math.cos(a)), y + h * (0.5 + k * Math.sin(a))]; });
  }
  const area = p => Math.abs(p.reduce((s, [a, b], i) => { const [c, d] = p[(i + 1) % p.length]; return s + a * d - c * b; }, 0)) / 2;
  // Vieleck am Bildrand abschneiden, Seite für Seite. Bloßes Begrenzen der Punkte würde Ecken freilegen.
  function clip(pts) {
    for (const [i, side, edge] of [[0, 1, 0], [0, -1, 1], [1, 1, 0], [1, -1, 1]]) {
      const inside = p => (p[i] - edge) * side >= 0, out = [];
      pts.forEach((p, k) => {
        const q = pts[(k + 1) % pts.length], cut = () => { const t = (edge - p[i]) / (q[i] - p[i]), r = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; r[i] = edge; return r; };
        if (inside(p)) { out.push(p); if (!inside(q)) out.push(cut()); } else if (inside(q)) out.push(cut());
      });
      pts = out;
    }
    return pts;
  }
  // Punkte im Bild → Abdeckung. null = zu klein.
  function freeform(points) {
    if (!points.every(p => p.every(Number.isFinite))) return null;
    const p = clip(points); if (p.length < 3) return null;
    const xs = p.map(k => k[0]), ys = p.map(k => k[1]), rect = rectFromPoints(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    if (!bigEnough(rect) || area(p) < MIN * MIN) return null;
    return { rect, shape: 'free', pts: p.map(([a, b]) => [clamp((a - rect[0]) / rect[2], 0, 1), clamp((b - rect[1]) / rect[3], 0, 1)]) };
  }
  // Dicht liegende Punkte weglassen, höchstens 300. Sonst wird langes Umfahren beim Zeichnen zäh.
  function thin(pts) {
    let out = pts;
    for (let d = 0.004; d === 0.004 || out.length > 300; d *= 1.5) out = out.reduce((l, p) => { const q = l[l.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= d) l.push(p); return l; }, []);
    return out;
  }
  // Was beim Ziehen entsteht. ratio: Breite durch Höhe des Bildes. Fast runde Ellipsen werden ein Kreis.
  function drawn(shape, pts, ratio) {
    const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], rect = rectFromPoints(ax, ay, bx, by);
    if (shape === 'free') return freeform(thin(pts).map(([a, b]) => [clamp(a, 0, 1), clamp(b, 0, 1)])) || { rect: [0, 0, 0, 0] };
    if (shape !== 'round') return { rect };
    const w = rect[2] * ratio, h = rect[3], d = (w + h) / 2, cx = ax + Math.sign(bx - ax) * d / ratio, cy = ay + Math.sign(by - ay) * d;
    const near = h > 0 && w / h > 0.78 && w / h < 1.28 && cx >= 0 && cx <= 1 && cy >= 0 && cy <= 1;
    return { rect: near ? rectFromPoints(ax, ay, cx, cy) : rect, shape };
  }
  function covers(m, x, y) {
    if (!contains(m.rect, x, y, 0)) return false;
    if (!m.shape || m.shape === 'rect') return true;
    if (m.shape === 'round') return ((x - m.rect[0]) / m.rect[2] - 0.5) ** 2 + ((y - m.rect[1]) / m.rect[3] - 0.5) ** 2 <= 0.25;
    let n = 0; const p = outline(m); // Umlaufzahl, passend zum Füllen der Fläche
    p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length], s = (c - a) * (y - b) - (x - a) * (d - b); if (b <= y && d > y && s > 0) n++; else if (b > y && d <= y && s < 0) n--; });
    return n !== 0;
  }
  // Platz für die Schrittnummer: bei freien Formen der Punkt mit dem größten Abstand zum Rand
  const anchors = new WeakMap();
  function anchor(m) { let a = anchors.get(m); if (!a) anchors.set(m, a = findAnchor(m)); return a; }
  function findAnchor(m) {
    const [x, y, w, h] = m.rect, mid = { x: x + w / 2, y: y + h / 2, w, h };
    if (m.shape !== 'free') return mid;
    const N = 16, p = outline(m); let best = null;
    const gap = (u, v) => p.reduce((d, [a, b], i) => { const [c, e] = p[(i + 1) % p.length], q = c - a, r = e - b, t = clamp(((u - a) * q + (v - b) * r) / (q * q + r * r || 1), 0, 1); return Math.min(d, Math.hypot(a + t * q - u, b + t * r - v)); }, 1);
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) {
      const u = x + (i + 0.5) / N * w, v = y + (k + 0.5) / N * h; if (!covers(m, u, v)) continue;
      const d = gap(u, v); if (!best || d > best.w / 2) best = { x: u, y: v, w: 2 * d, h: 2 * d };
    }
    return best || mid;
  }
  // Farbe einer Abdeckung. Ohne Angabe gilt die übliche Klebestreifenfarbe.
  const TAPES = ['orange', 'blue', 'green', 'pink', 'violet', 'grey'], goodColor = c => c === undefined || TAPES.includes(c);
  const setColor = (masks, id, color) => masks.map(m => m.id === id ? { ...m, color: color === 'orange' ? undefined : color } : m);
  // Form und Farbe ohne alles andere, für Kopien, Schablonen und Speichern
  const shapeOnly = m => ({ ...(m.shape === 'free' ? { shape: 'free', pts: m.pts.map(p => [...p]) } : m.shape === 'round' ? { shape: 'round' } : {}), ...(m.color && m.color !== 'orange' && goodColor(m.color) ? { color: m.color } : {}) });
  const goodShape = m => goodColor(m.color) && (m.shape === undefined || m.shape === 'round' || (m.shape === 'free' && Array.isArray(m.pts) && m.pts.length > 2 && m.pts.length <= 1200 && m.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && v >= 0 && v <= 1))));
  // Nicht rechteckige Abdeckung mit einer Punktabbildung übertragen. null = liegt außerhalb.
  const remap = (m, f) => { const k = freeform(outline(m).map(p => f(...p))); return k && { ...m, ...k }; };

  // ---------- Markierungen ----------
  /* { slot, kind, color, pts, w, keep }. keep: schon in der Vorschau gezeichnet, bleibt bei „Neu verdecken“ und wird mitgespeichert.
     w: Breite des Textmarkers, Anteil der Bildhöhe */
  const MARKS = ['pen', 'marker', 'area', 'ring', 'arrow'], INKS = ['red', 'blue', 'green', 'yellow', 'violet'], twoPoint = kind => ['area', 'ring', 'arrow'].includes(kind);
  const mapMarks = (list, slot, f, grow) => list.map(k => k.slot === slot ? { ...k, pts: k.pts.map(p => f(...p)), w: k.w * grow } : k)
    .filter(k => k.slot !== slot || (k.pts.flat().every(Number.isFinite) && [0, 1].every(i => Math.max(...k.pts.map(p => p[i])) >= 0 && Math.min(...k.pts.map(p => p[i])) <= 1)));
  const goodMark = k => k && ['A', 'B', 'C'].includes(k.slot) && MARKS.includes(k.kind) && INKS.includes(k.color) && Number.isFinite(k.w) && k.w >= 0 && Array.isArray(k.pts) && k.pts.length > 0 && k.pts.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) && (!twoPoint(k.kind) || k.pts.length === 2);

  // ---------- Masken und Schritte ----------
  const stepNumbers = masks => [...new Set(masks.map(m => m.step))].sort((a, b) => a - b);
  // Schritte lückenlos als 1..n nummerieren
  function compact(masks) {
    const nums = stepNumbers(masks);
    return masks.map(m => ({ ...m, step: nums.indexOf(m.step) + 1 }));
  }
  /* Automatische Kopplung: Die n-te Maske in A und die n-te in B bilden Schritt n.
     Eine neue Maske bekommt den ersten Schritt, der auf ihrer Seite noch fehlt. */
  function suggestStep(masks, slot) {
    const nums = stepNumbers(masks);
    for (const n of nums) if (!masks.some(m => m.step === n && m.slot === slot)) return n;
    return nums.length + 1;
  }
  let counter = 0;
  function addMask(masks, slot, rect, form) {
    if (!bigEnough(rect)) return { masks, id: null };
    const id = 'm' + (++counter);
    return { masks: [...masks, { id, slot, rect, ...shapeOnly(form || {}), step: suggestStep(masks, slot) }], id };
  }
  const removeMask = (masks, id) => compact(masks.filter(m => m.id !== id));
  const setRect = (masks, id, rect) => masks.map(m => m.id === id ? { ...m, rect } : m);
  function setStep(masks, id, step) {
    return compact(masks.map(fixed).map(m => m.id === id ? { ...m, step } : m));
  }
  // Schritt mit seinem Nachbarn tauschen
  /* Zeilen einer Spalte. ink: Anteil dunkler Punkte je Pixelreihe. Ergebnis: Grenzen von 0 bis 1, lückenlos, damit nie ein Rest frei bleibt.
     Waagerechte Tabellenlinien zählen nicht als Schrift. Punkte und Umlautzeichen gehören zur nächsten Zeile. null, wenn es keine zwei Zeilen gibt. */
  function rows(ink) {
    const n = ink.length, text = ink.map(v => v > 0.6 ? 0 : v), top = [...text].sort((a, b) => b - a)[Math.floor(n * 0.03)] || 0, min = Math.max(0.006, top * 0.12); let runs = [];
    text.forEach((v, i) => { if (v < min) return; const r = runs[runs.length - 1]; if (r && i - r[1] <= 1) r[1] = i; else runs.push([i, i]); });
    runs = runs.filter(r => r[1] - r[0] > 0); if (runs.length < 2) return null;
    const sizes = runs.map(r => r[1] - r[0] + 1).sort((a, b) => a - b), usual = sizes[Math.floor(sizes.length * 0.7)], out = [];
    // Kleine Stücke an die nächste Zeile hängen, wenn sie dicht dabei liegen
    // Auch „l’escalier“ ist eine Zeile: Zwischen Oberlängen und Rest wird die Schrift kurz dünn, reißt aber nicht ab
    const thin = (p, r) => r[0] - p[1] <= usual * 0.2 + 1 && r[1] - p[0] + 1 <= usual * 1.8 && text.slice(p[1] + 1, r[0]).every(v => v > min * 0.4);
    for (const r of runs) { const p = out[out.length - 1], small = k => k[1] - k[0] + 1 < usual * 0.45; if (p && (thin(p, r) || (r[0] - p[1] < usual * 0.45 && (small(p) || small(r))))) p[1] = r[1]; else out.push([...r]); }
    const lines = out.filter(r => r[1] - r[0] + 1 >= usual * 0.35); if (lines.length < 2 || lines.length > 60) return null;
    return [0, ...lines.slice(1).map((r, i) => (lines[i][1] + r[0] + 1) / 2 / n), 1];
  }
  // Schritte mischen. was merkt sich den alten Platz, stepsBack stellt ihn wieder her. Stellen mit gleichem Schritt bleiben zusammen.
  function mix(masks, random) {
    const nums = stepNumbers(masks), to = [...nums]; if (nums.length < 2) return masks;
    do for (let i = to.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [to[i], to[j]] = [to[j], to[i]]; } while (to.every((v, i) => v === nums[i]));
    return masks.map(m => ({ ...m, was: m.was === undefined ? m.step : m.was, step: to[nums.indexOf(m.step)] }));
  }
  const mixed = masks => masks.some(m => m.was !== undefined), fixed = ({ was, ...m }) => m;
  const stepsBack = masks => compact(masks.map(m => fixed({ ...m, step: m.was === undefined ? 1e6 + m.step : m.was })));
  function moveStep(masks, step, dir) {
    const to = step + dir, n = stepNumbers(masks).length;
    if (to < 1 || to > n) return masks;
    return masks.map(fixed).map(m => m.step === step ? { ...m, step: to } : m.step === to ? { ...m, step } : m);
  }
  const rotateMasks = (masks, slot) => masks.map(m => m.slot === slot ? { ...m, rect: rotateRect(m.rect), ...(m.pts ? { pts: m.pts.map(([a, b]) => [1 - b, a]) } : {}) } : m);
  function cropMasks(masks, slot, crop) {
    const inside = r => r[0] >= crop[0] && r[1] >= crop[1] && r[0] + r[2] <= crop[0] + crop[2] && r[1] + r[3] <= crop[1] + crop[3];
    return compact(masks.map(m => m.slot !== slot ? m : !m.shape || inside(m.rect) ? { ...m, rect: cropRect(m.rect, crop) } : remap(m, (a, b) => [(a - crop[0]) / crop[2], (b - crop[1]) / crop[3]])).filter(m => m && m.rect));
  }

  const warpMasks = (masks, slot, quad) => compact(masks.map(m => m.slot !== slot ? m : m.shape ? remap(m, quadMap(quad).from) : { ...m, rect: warpRect(m.rect, quad) }).filter(m => m && m.rect));

  // ---------- Aufdecken ----------
  // open: offene Masken-IDs. last: zuletzt geöffnete. past: frühere Zustände für „Zurück“.
  const closed = () => ({ open: [], last: [], past: [] });
  const push = (s, open, last) => ({ open, last, past: [...s.past, s.open] });
  const isOpen = (s, id) => s.open.includes(id);

  function nextIds(masks, s, staggered) {
    for (const n of stepNumbers(masks)) {
      const todo = masks.filter(m => m.step === n && !isOpen(s, m.id));
      if (!todo.length) continue;
      if (!staggered) return todo.map(m => m.id);
      const slot = todo.map(m => m.slot).sort()[0];
      return todo.filter(m => m.slot === slot).map(m => m.id);
    }
    return [];
  }
  function next(masks, s, staggered) {
    const ids = nextIds(masks, s, staggered);
    return ids.length ? push(s, [...s.open, ...ids], ids) : s;
  }
  function back(s) {
    if (!s.past.length) return s;
    return { open: s.past[s.past.length - 1], last: [], past: s.past.slice(0, -1) };
  }
  function toggleIds(s, ids, open) {
    return open ? push(s, [...s.open, ...ids.filter(i => !isOpen(s, i))], ids)
                : push(s, s.open.filter(i => !ids.includes(i)), []);
  }
  // Tipp auf eine Maske: gleichzeitig = ganze Gruppe, versetzt = nur diese Fläche
  function tap(masks, s, id, staggered) {
    const m = masks.find(k => k.id === id);
    if (!m) return s;
    const ids = staggered ? [id] : masks.filter(k => k.step === m.step).map(k => k.id);
    return toggleIds(s, ids, !isOpen(s, id));
  }
  function toggleStep(masks, s, step) {
    const ids = masks.filter(m => m.step === step).map(m => m.id);
    return ids.length ? toggleIds(s, ids, !ids.every(i => isOpen(s, i))) : s;
  }
  // Leert auch den Verlauf: Nach „Neu verdecken“ darf „Zurück“ keine Lösung mehr zeigen.
  const coverAll = () => closed();
  const revealAll = (masks, s) => push(s, masks.map(m => m.id), []);
  function progress(masks, s) {
    const nums = stepNumbers(masks);
    return { total: nums.length, done: nums.filter(n => masks.every(m => m.step !== n || isOpen(s, m.id))).length };
  }

  // ---------- Zoom (Mitte in Bildkoordinaten) ----------
  function clampView(v) {
    const scale = clamp(v.scale, 1, 5), h = 0.5 / scale;
    return { scale, cx: clamp(v.cx, h, 1 - h), cy: clamp(v.cy, h, 1 - h) };
  }

  // Anfang eines Bildes im Rahmen: passt es hinein, mittig (oder oben), sonst nach Bildmitte „centre“
  const along = (size, frame, start, centre, top) => size <= frame ? start + (top ? 0 : (frame - size) / 2)
    : clamp(start + frame / 2 - centre * size, start + frame - size, start);
  // Zoom um Faktor f, der Punkt (x, y) bleibt unter dem Finger. p: { image: [x,y,w,h], frame: [x,y,w,h] }
  function zoomView(v, f, x, y, p) {
    const scale = clamp(v.scale * f, 1, 5), k = scale / v.scale, [ix, iy, iw, ih] = p.image, [fx, fy, fw, fh] = p.frame;
    const centre = (m, i, size, a, len) => (a + len / 2 - (m - (m - i) * k)) / (size * k);
    return clampView({ scale, cx: centre(x, ix, iw, fx, fw), cy: centre(y, iy, ih, fy, fh) });
  }
  // Für ein einzelnes Bild: Mitte so begrenzen, dass Verschieben am Rand sofort wieder greift
  function tight(v, p) {
    const lim = (c, size, frame) => size <= frame ? 0.5 : clamp(c, frame / 2 / size, 1 - frame / 2 / size);
    return { scale: v.scale, cx: lim(v.cx, p.image[2], p.frame[2]), cy: lim(v.cy, p.image[3], p.frame[3]) };
  }
  const panView = (v, dx, dy, p) => clampView({ scale: v.scale, cx: v.cx - dx / p.image[2], cy: v.cy - dy / p.image[3] });

  const api = { rows, mix, mixed, stepsBack, TAPES, setColor, SHAPES, MARKS, INKS, outline, clip, freeform, drawn, covers, anchor, shapeOnly, goodShape, twoPoint, mapMarks, goodMark, clamp, rectFromPoints, bigEnough, moveRect, rotateRect, cropRect, contains, stepNumbers, compact, suggestStep,
    addMask, removeMask, setRect, setStep, moveStep, rotateMasks, cropMasks, quadMap, goodQuad, warpRect, warpMasks, insetQuad, closed, isOpen, nextIds, next, back, tap,
    toggleStep, coverAll, revealAll, progress, clampView, along, zoomView, panView, tight };
  root.TR = root.TR || {};
  root.TR.lesson = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
