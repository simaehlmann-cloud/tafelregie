/* Arbeitsblatt und Lösung als neue, flache Seitenbilder (A4, 200 dpi). Verdeckte Stellen werden vor dem Speichern weiß übermalt. */
(function () {
  'use strict';
  const { cloze: Z, image: I, lesson: L } = window.TR, LONG = 2339, SHORT = 1654, M = 120, INK = '#111', FONT = 'Andika, "Trebuchet MS", sans-serif';
  const font = (x, size, bold) => { x.font = `${bold ? 700 : 400} ${size}px ${FONT}`; };
  function lines(x, text, max) {
    const out = []; let l = '';
    for (const w of String(text).split(/[ \n\t]+/)) { const t = l ? l + ' ' + w : w; if (l && x.measureText(t).width > max) { out.push(l); l = w; } else l = t; }
    return l ? [...out, l] : out;
  }
  function page(landscape, o, first) {
    const c = I.canvas(landscape ? LONG : SHORT, landscape ? SHORT : LONG), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = INK; x.textBaseline = 'alphabetic';
    let y = M + 30; font(x, 34);
    if (o.solution) { font(x, 40, true); x.fillText(o.labels.solution, M, y); }
    else { x.fillText(o.labels.name, M, y); const a = M + x.measureText(o.labels.name).width + 14, d = c.width - M - 460; x.fillRect(a, y + 6, d - a - 40, 2); x.fillText(o.labels.date, d, y); const b = d + x.measureText(o.labels.date).width + 14; x.fillRect(b, y + 6, c.width - M - b, 2); }
    y += 50;
    if (first && o.prompt) { font(x, 52, true); for (const l of lines(x, o.prompt, c.width - 2 * M)) { y += 66; x.fillText(l, M, y); } y += 24; }
    return { c, x, y: y + 20, bottom: c.height - M };
  }
  function number(x, n, a, b) { font(x, 28, true); x.textBaseline = 'top'; x.fillText(n, a + 8, b + 4); x.textBaseline = 'alphabetic'; }
  function pictures(o) {
    const names = Object.keys(o.slots).filter(k => o.slots[k].image), one = o.slots[names[0]].image;
    const landscape = names.length > 1 || one.width > one.height * 1.15, p = page(landscape, o, true), { x } = p;
    const gap = 60, w = (p.c.width - 2 * M - gap * (names.length - 1)) / names.length;
    names.forEach((name, i) => {
      const { image, title } = o.slots[name], left = M + i * (w + gap); let top = p.y;
      if (names.length > 1 || title) { font(x, 36, true); x.fillText(names.length > 1 ? (title ? `${name} · ${title}` : name) : title, left, top + 34); top += 60; }
      const k = Math.min(w / image.width, (p.bottom - top) / image.height), iw = image.width * k, ih = image.height * k;
      x.imageSmoothingQuality = 'high'; x.drawImage(image, left, top, iw, ih);
      for (const k of o.marks || []) if (k.slot === name) window.TR.render.mark(x, k, left, top, iw, ih, 6);
      for (const m of o.masks) if (m.slot === name) {
        if (m.shape) {
          const box = [left, top, iw, ih], at = L.anchor(m); window.TR.render.trace(x, m, box, 1.5); x.lineJoin = 'round';
          if (!o.solution) { x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 5; x.fill(); x.stroke(); }
          x.strokeStyle = x.fillStyle = INK; x.lineWidth = 3; x.stroke(); font(x, 28, true); const t = String(m.step), tw = x.measureText(t).width, r = left + (m.rect[0] + m.rect[2]) * iw;
          if (o.solution) x.fillText(t, r + 28 < left + iw ? r + 8 : left + m.rect[0] * iw - tw - 8, top + m.rect[1] * ih + 28); else x.fillText(t, left + at.x * iw - tw / 2, top + at.y * ih + 10);
          continue;
        }
        const a = Math.floor(left + m.rect[0] * iw) - 1, b = Math.floor(top + m.rect[1] * ih) - 1, r = Math.ceil(left + (m.rect[0] + m.rect[2]) * iw) + 1, d = Math.ceil(top + (m.rect[1] + m.rect[3]) * ih) + 1;
        if (!o.solution) { x.fillStyle = '#fff'; x.fillRect(a, b, r - a, d - b); }
        x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(a + 1.5, b + 1.5, r - a - 3, d - b - 3); x.fillStyle = INK;
        // In der Lösung steht die Nummer neben der Fläche, damit sie nichts verdeckt
        if (o.solution) { font(x, 28, true); const t = String(m.step); x.fillText(t, r + 8 + 20 < left + iw ? r + 8 : a - x.measureText(t).width - 8, b + 28); } else number(x, m.step, a, b);
      }
    });
    return [{ canvas: p.c, landscape }];
  }
  function text(o) {
    const SIZE = 46, STEP = 108, width = SHORT - 2 * M, probe = I.canvas(1, 1).getContext('2d'); font(probe, SIZE);
    const measure = s => probe.measureText(s).width;
    // Handschrift braucht mehr Platz als Druckschrift: Lücke etwa 1,3-mal so breit wie die längste Antwort
    const longest = Math.max(...o.gaps.map(g => measure(o.text.slice(g.from, g.to)))), pages = [];
    const use = Z.layout(o.text, o.gaps, width, measure, Math.min(width / 1.4, Math.max(210, longest * 0.9)));
    let p = page(false, o, true), y = p.y, line = 0;
    const next = () => { pages.push({ canvas: p.c, landscape: false }); p = page(false, o, false); y = p.y; };
    for (const q of use.pieces) {
      while (line < q.line) { line++; y += STEP; if (y + STEP > p.bottom) next(); }
      const { x } = p, base = y + STEP * 0.7, left = M + q.x;
      font(x, SIZE); x.fillStyle = INK;
      if (!q.gap) { x.fillText(q.text, left, base); continue; }
      x.fillRect(left + 4, base + 12, q.w - 8, 3); number(x, q.gap, left - 4, base - 44);
      if (o.solution) { font(x, SIZE, true); const w = x.measureText(q.text).width, k = Math.min(1, (q.w - 40) / w); x.save(); x.translate(left + 32 + (q.w - 40 - w * k) / 2, base); x.scale(k, 1); x.fillText(q.text, 0, 0); x.restore(); }
    }
    if (o.bank) {
      y += STEP * 1.5; font(p.x, 42);
      const list = lines(p.x, o.bank.map(w => w.replace(/ /g, '\u00a0')).join('  ·  '), width - 60), h = list.length * 64 + 110;
      if (y + h > p.bottom) next();
      const { x } = p; x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(M, y, width, h);
      font(x, 34, true); x.fillText(o.labels.bank, M + 30, y + 52); font(x, 42); list.forEach((l, i) => x.fillText(l, M + 30, y + 112 + i * 64));
    }
    pages.push({ canvas: p.c, landscape: false });
    return pages;
  }
  // o: { kind, slots, masks, text, gaps, bank, prompt, solution, labels }
  const sheet = o => o.kind === 'cloze' ? text(o) : pictures(o);
  const toPdf = pages => window.TR.makePdf(pages.map(({ canvas, landscape }) => {
    const b = atob(canvas.toDataURL('image/jpeg', 0.88).split(',')[1]);
    return { jpeg: Uint8Array.from(b, c => c.charCodeAt(0)), w: canvas.width, h: canvas.height, landscape };
  }));
  window.TR.blatt = { sheet, toPdf };
})();
