/* Klassenansicht als reine Zeichenfunktion: Unterrichtskopie + Aufdeckzustand → Pixel.
   Verdeckte Stellen werden deckend übermalt. Nur dieses fertige Bild geht an die Zweitanzeige. */
(function () {
  'use strict';
  const L = window.TR.lesson;
  const C = window.TR.theme.now, INK = window.TR.theme.INK, colours = window.TR.theme.tape, FONT = 'Andika, "Trebuchet MS", sans-serif';

  function wrap(x, text, max) {
    const lines = []; let line = '';
    for (const w of String(text).split(/[ \n\t]+/)) {
      const t = line ? line + ' ' + w : w;
      if (line && x.measureText(t).width > max) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  function heading(x, text, w, u) {
    let size = u * 0.058, lines;
    do { x.font = `700 ${size}px ${FONT}`; lines = wrap(x, text, w); size *= 0.93; } while (lines.length > 2 && size > 11);
    return { lines, size: size / 0.93 };
  }

  /* Liefert auch die Lage der Bilder zurück, damit Tippen und Zeichnen dieselbe Rechnung benutzen. */
  function classView(cv, scene) {
    const x = cv.getContext('2d'), w = cv.width, full = cv.height, u = Math.min(w, full * 1.5, 1.35 * Math.min(w, full));
    let h = full;
    const { slots, masks, state, view, prompt, progress } = scene;
    const pad = Math.round(u * 0.03), panels = {};
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = C.text; x.textBaseline = 'alphabetic'; x.textAlign = 'left';

    const count = prompt && progress.total ? `${progress.done} / ${progress.total}` : '';
    const small = Math.max(11, u * 0.032);
    x.font = `400 ${small}px ${FONT}`;
    const cw = x.measureText(count).width;
    // Timer oben rechts. Die Breite richtet sich nach den breitesten Ziffern, damit das Bild nicht jede Sekunde springt.
    const clock = scene.timer, big = u * 0.058; let tw = 0; if (clock) { x.font = `700 ${big}px ${FONT}`; tw = x.measureText(clock.text.replace(/\d/g, '8')).width + big * 0.8 + (count ? pad : 0); }
    const head = heading(x, prompt || ' ', w - 3 * pad - cw - tw, u);
    let y = pad + head.size;
    head.lines.forEach((t, i) => x.fillText(t, pad, y + i * head.size * 1.2));
    x.font = `400 ${small}px ${FONT}`;
    x.fillText(count, w - pad - cw - tw, y);
    if (clock) {
      const bw = tw - (count ? pad : 0), a = w - pad - bw, b = pad * 0.6; x.fillStyle = clock.done ? C.pen : C.brand; x.fillRect(a, b, bw, big * 1.35);
      x.fillStyle = '#fff'; x.font = `700 ${big}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(clock.text, a + bw / 2, b + big * 0.72); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = C.text; y = Math.max(y, b + big * 1.35);
    }
    y = prompt || clock ? y + Math.max(0, head.lines.length - 1) * head.size * 1.2 + pad : 0; // ohne Überschrift gehört dem Bild die ganze Fläche

    if (scene.bank && scene.bank.length) {
      const size = Math.max(12, u * 0.036), step = size * 1.5;
      x.font = `400 ${size}px ${FONT}`;
      const list = wrap(x, scene.bank.map(b => b.replace(/ /g, '\u00a0')).join('  ·  '), w - 4 * pad), box = list.length * step + size * 0.7;
      h -= box + pad;
      x.strokeStyle = C.edge; x.lineWidth = Math.max(1.5, u * 0.003); x.strokeRect(pad, h, w - 2 * pad, box);
      x.textAlign = 'center'; list.forEach((l, i) => x.fillText(l, w / 2, h + size * 1.35 + i * step)); x.textAlign = 'left';
      h -= pad * 0.4;
    }
    const aid = scene.aid || null, swipe = !!aid && aid.kind === 'swipe' && slots.A.image && slots.B.image;
    // Bildinhalt mit allen Abdeckungen. Lupe und Schieber benutzen dieselbe Funktion, damit nie etwas Verdecktes durchkommt.
    const content = (name, [ix, iy, iw, ih], [cx, cy, cw, ch]) => {
      x.save();
      x.beginPath(); x.rect(Math.floor(cx), Math.floor(cy), Math.ceil(cw), Math.ceil(ch)); x.clip();
      x.imageSmoothingQuality = 'high';
      x.drawImage(slots[name].image, ix, iy, iw, ih);
      // Vorbereitete Markierungen liegen unter den Abdeckungen und erscheinen mit dem Aufdecken
      const marks = (scene.strokes || []).filter(p => p.slot === name), thin = Math.max(2, u * 0.007);
      for (const p of marks) if (p.keep) mark(x, p, ix, iy, iw, ih, thin);
      for (const m of masks) {
        if (m.slot !== name) continue;
        const a = Math.floor(ix + m.rect[0] * iw) - 1, b = Math.floor(iy + m.rect[1] * ih) - 1;
        const c = Math.ceil(ix + (m.rect[0] + m.rect[2]) * iw) + 1, d = Math.ceil(iy + (m.rect[1] + m.rect[3]) * ih) + 1;
        if (m.shape) form(x, m, [ix, iy, iw, ih], !L.isOpen(state, m.id) ? 'closed' : state.last.includes(m.id) ? 'last' : '', u);
        else if (!L.isOpen(state, m.id)) tape(x, a, b, c - a, d - b, m.step, u, colours(m.color));
        else if (state.last.includes(m.id)) {
          const t = Math.max(3, u * 0.007);
          x.strokeStyle = colours(m.color)[1]; x.lineWidth = t; x.strokeRect(a - t / 2, b - t / 2, c - a + t, d - b + t);
        }
      }
      for (const p of marks) if (!p.keep) mark(x, p, ix, iy, iw, ih, thin);
      x.restore();
    };
    const fit = (image, [fx, fy, fw, fh]) => {
      const k = Math.min(fw / image.width, fh / image.height) * view.scale, iw = image.width * k, ih = image.height * k;
      return [L.along(iw, fw, fx, view.cx, false), L.along(ih, fh, fy, view.cy, !!prompt), iw, ih];
    };
    if (swipe) {
      const lh = small * 1.55, frame = [pad, y + lh + small * 0.25, w - 2 * pad, h - y - pad * 0.6 - lh - small * 0.25];
      const a = fit(slots.A.image, frame), left = Math.max(a[0], frame[0]), right = Math.min(a[0] + a[2], frame[0] + frame[2]);
      // Annähernd gleiches Format: genau übereinander legen, damit sich Vorher und Nachher decken
      const same = Math.abs(slots.A.image.width / slots.A.image.height / (slots.B.image.width / slots.B.image.height) - 1) < 0.06, b = same ? a : fit(slots.B.image, frame);
      const l0 = same ? left : Math.min(left, Math.max(b[0], frame[0])), r0 = same ? right : Math.max(right, Math.min(b[0] + b[2], frame[0] + frame[2])), cut = l0 + (r0 - l0) * aid.split;
      const fa = [frame[0], frame[1], cut - frame[0], frame[3]], fb = [cut, frame[1], frame[0] + frame[2] - cut, frame[3]];
      content('A', a, fa); content('B', b, fb);
      x.fillStyle = C.text; x.font = `700 ${small}px ${FONT}`;
      const name = k => slots[k].title ? `${k} · ${slots[k].title}` : k, half = (w - 3 * pad) / 2;
      x.fillText(cutText(x, name('A'), half), pad, y + small); const tb = cutText(x, name('B'), half); x.fillText(tb, w - pad - x.measureText(tb).width, y + small);
      const ih = Math.min(frame[3], Math.max(a[3], b[3])), mid = frame[1] + ih / 2, r = Math.max(13, u * 0.026), t = Math.max(3, u * 0.006);
      x.fillStyle = '#fff'; x.fillRect(cut - t, frame[1], 2 * t, ih); x.fillStyle = C.brand; x.fillRect(cut - t / 2, frame[1], t, ih);
      x.beginPath(); x.arc(cut, mid, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = t; x.stroke();
      x.lineWidth = Math.max(2, r * 0.16); x.lineCap = x.lineJoin = 'round'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cut + s * r * 0.25, mid - r * 0.35); x.lineTo(cut + s * r * 0.6, mid); x.lineTo(cut + s * r * 0.25, mid + r * 0.35); x.stroke(); }
      panels.A = { frame: fa, image: a, whole: frame, span: [l0, r0 - l0] }; panels.B = { frame: fb, image: b, whole: frame, span: [l0, r0 - l0] };
      return panels;
    }
    const names = Object.keys(slots).filter(k => slots[k].image), n = names.length || 1;
    // Quer immer nebeneinander. Hochkant entscheidet, was die Bilder größer zeigt.
    const zoom = (a, b) => names.reduce((sum, k) => sum + Math.min(a / slots[k].image.width, Math.max(1, b - small * 1.8) / slots[k].image.height), 0);
    const side = w >= h * 1.2 || zoom((w - pad * (n + 1)) / n, h - y - pad * 0.6) >= zoom(w - 2 * pad, (h - y - pad * (n - 1) - pad * 0.6) / n);
    const pw = side ? (w - pad * (n + 1)) / n : w - 2 * pad;
    const ph = side ? h - y - pad * 0.6 : (h - y - pad * (n - 1) - pad * 0.6) / n;
    names.forEach((name, i) => {
      const { image, title } = slots[name];
      const px = side ? pad + i * (pw + pad) : pad, py = side ? y : y + i * (ph + pad);
      const lh = n === 1 && !title ? 0 : small * 1.55;
      x.fillStyle = C.text; x.font = `700 ${small}px ${FONT}`;
      // Ein einzelnes Bild ohne Titel braucht keine Überschrift
      const bare = n === 1 && !title;
      let label = title ? (n === 1 ? title : `${name} · ${title}`) : name;
      label = cutText(x, label, pw);
      if (!bare) x.fillText(label, px, py + small);
      if (!bare) x.fillRect(px, Math.round(py + lh - small * 0.12), pw, Math.max(1, Math.round(small * 0.08)));
      // Bild einpassen, dann Zoom anwenden
      const fx = px, fy = py + lh + small * 0.25, fw = pw, fh = ph - lh - small * 0.25;
      const frame = [fx, fy, fw, fh], place = fit(image, frame);
      content(name, place, frame);
      panels[name] = { frame, image: place };
    });
    if (aid) help(aid);
    return panels;

    // ---------- Fokuslicht, Lupe, Lesefenster ----------
    function help(o) {
      const line = Math.max(2, u * 0.005);
      if (o.kind === 'read') {
        // Außerhalb des Streifens deckend, damit wirklich nichts vorab zu lesen ist
        for (const name of names) {
          const { frame: [fx, fy, fw, fh], image: [ix, iy, iw, ih] } = panels[name], top = Math.max(fy, iy), end = Math.min(fy + fh, iy + ih);
          const a = Math.min(end, Math.max(top, iy + o.y * ih)), b = Math.min(end, Math.max(top, iy + (o.y + o.h) * ih)), l = Math.max(fx, ix), r = Math.min(fx + fw, ix + iw);
          x.fillStyle = COVER;
          if (!o.keep && a > top) x.fillRect(Math.floor(l) - 1, Math.floor(top) - 1, Math.ceil(r - l) + 2, Math.ceil(a - top) + 1);
          if (b < end) x.fillRect(Math.floor(l) - 1, Math.floor(b), Math.ceil(r - l) + 2, Math.ceil(end - b) + 2);
          if (b > a) { x.fillStyle = C.brand; if (!o.keep) x.fillRect(l, a - line / 2, r - l, line); x.fillRect(l, b - line / 2, r - l, line); }
        }
        return;
      }
      const p = panels[o.slot]; if (!p) return;
      const [fx, fy, fw, fh] = p.frame, [ix, iy, iw, ih] = p.image, clampX = v => Math.min(fx + fw, Math.max(fx, v)), clampY = v => Math.min(fy + fh, Math.max(fy, v));
      const a = clampX(ix + o.rect[0] * iw), b = clampY(iy + o.rect[1] * ih), c = clampX(ix + (o.rect[0] + o.rect[2]) * iw), d = clampY(iy + (o.rect[1] + o.rect[3]) * ih);
      if (o.kind === 'spot') {
        x.fillStyle = 'rgba(8,16,13,.84)'; x.beginPath(); x.rect(0, 0, w, full); if (c > a && d > b) x.rect(a, b, c - a, d - b); x.fill('evenodd');
        return;
      }
      if (c - a < 2 || d - b < 2) return;
      // Vergrößerte Kopie dort, wo sie die Quelle am wenigsten verdeckt
      const bw = fw * 0.62, bh = fh * 0.5, k = Math.min(bw / (c - a), bh / (d - b), 5), lw = (c - a) * k, lh = (d - b) * k; if (k < 1.05) return;
      let best = null;
      for (const X of [fx, fx + fw - lw, fx + (fw - lw) / 2]) for (const Y of [fy, fy + fh - lh, fy + (fh - lh) / 2]) {
        const over = Math.max(0, Math.min(c, X + lw) - Math.max(a, X)) * Math.max(0, Math.min(d, Y + lh) - Math.max(b, Y)), far = Math.hypot(X + lw / 2 - (a + c) / 2, Y + lh / 2 - (b + d) / 2);
        const cost = over * 1e4 + far; if (!best || cost < best.cost) best = { cost, X, Y };
      }
      const { X, Y } = best; x.strokeStyle = C.brand; x.lineWidth = line;
      x.beginPath(); x.moveTo((a + c) / 2, (b + d) / 2); x.lineTo(X + lw / 2, Y + lh / 2); x.stroke();
      content(o.slot, p.image, [a, b, c - a, d - b]); x.strokeRect(a, b, c - a, d - b);
      x.fillStyle = '#fff'; x.fillRect(X, Y, lw, lh);
      content(o.slot, [X - (a - ix) * k, Y - (b - iy) * k, iw * k, ih * k], [X, Y, lw, lh]); x.lineWidth = line * 1.6; x.strokeStyle = C.brand; x.strokeRect(X, Y, lw, lh);
      p.lens = [X, Y, lw, lh];
    }
  }
  const COVER = '#dfe8e2';
  function cutText(x, text, max) { let s = text; while (s.length > 3 && x.measureText(s).width > max) s = s.slice(0, -2) + '…'; return s; }
  /* Eine Markierung zeichnen. Durchscheinende Farben werden multipliziert, Schrift bleibt darunter voll lesbar. */
  function mark(x, k, ix, iy, iw, ih, thin) {
    const [line, fill] = INK[k.color] || INK.red, p = k.pts.map(([a, b]) => [ix + a * iw, iy + b * ih]), [a, b] = [p[0], p[p.length - 1]];
    x.save(); x.strokeStyle = line; x.lineWidth = thin; x.lineCap = x.lineJoin = 'round';
    if (k.kind === 'marker') { x.globalCompositeOperation = 'multiply'; x.lineCap = 'butt'; if (p.length < 2) x.lineCap = 'round'; stroke(x, k.pts, ix, iy, iw, ih, fill, Math.max(4, k.w * ih)); }
    else if (k.kind === 'area') { x.globalCompositeOperation = 'multiply'; x.fillStyle = fill; x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
    else if (k.kind === 'ring') { x.beginPath(); x.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7); x.stroke(); }
    else if (k.kind === 'arrow') {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]), s = Math.min(thin * 5, len * 0.6);
      x.beginPath(); x.moveTo(...a); x.lineTo(...b); for (const d of [-0.5, 0.5]) { x.moveTo(b[0] - s * Math.cos(w + d), b[1] - s * Math.sin(w + d)); x.lineTo(...b); } x.stroke();
    } else stroke(x, k.pts, ix, iy, iw, ih, line, thin);
    x.restore();
  }
  // Umriss einer Abdeckung als Pfad. grow: Rand in Pixeln, damit an der Kante nichts durchscheint
  function trace(x, m, [ix, iy, iw, ih], grow) {
    x.beginPath();
    if (m.shape === 'round') { const [a, b, w, h] = m.rect; x.ellipse(ix + (a + w / 2) * iw, iy + (b + h / 2) * ih, Math.max(0, w * iw / 2 + grow), Math.max(0, h * ih / 2 + grow), 0, 0, 2 * Math.PI); }
    else L.outline(m).forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](ix + a * iw, iy + b * ih));
    x.closePath();
  }
  // Runde und freie Abdeckung, zu oder gerade geöffnet
  function form(x, m, box, state, u) {
    if (!state) return;
    const [fill, edge] = colours(m.color); x.lineJoin = 'round'; trace(x, m, box, 1.5);
    if (state === 'last') { x.strokeStyle = edge; x.lineWidth = Math.max(3, u * 0.007); x.stroke(); return; }
    x.fillStyle = fill; x.fill(); x.strokeStyle = edge; x.lineWidth = Math.max(3, u * 0.003); x.stroke();
    const k = L.anchor(m), a = k.x, b = k.y, w = k.w, h = k.h * box[3];
    x.fillStyle = C.text; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.max(10, Math.min(h * 0.6, w * box[2] * 0.5, u * 0.05))}px ${FONT}`;
    x.fillText(m.step, box[0] + a * box[2], box[1] + b * box[3] + h * 0.02);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  function stroke(x, pts, ix, iy, iw, ih, color, width) {
    x.strokeStyle = color; x.lineWidth = width; x.lineJoin = 'round';
    x.beginPath();
    pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](ix + a * iw, iy + b * ih));
    if (pts.length === 1) x.lineTo(ix + pts[0][0] * iw + 0.1, iy + pts[0][1] * ih);
    x.stroke();
  }
  function tape(x, a, b, w, h, step, u, [fill, edge]) {
    x.fillStyle = fill; x.fillRect(a, b, w, h);
    x.strokeStyle = edge; x.lineWidth = Math.max(1, u * 0.002);
    x.strokeRect(a + x.lineWidth / 2, b + x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth);
    x.fillStyle = C.text; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.max(10, Math.min(h * 0.6, w * 0.5, u * 0.05))}px ${FONT}`;
    x.fillText(step, a + w / 2, b + h / 2 + h * 0.03);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  function neutral(cv, text) {
    const x = cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = C.brand; x.fillRect(0, 0, cv.width, cv.height);
    if (!text) return;
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${Math.min(cv.width, cv.height) * 0.07}px ${FONT}`;
    x.fillText(text, cv.width / 2, cv.height / 2);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  }
  window.TR.render = { classView, neutral, mark, trace };
})();
