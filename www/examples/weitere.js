/* Englisch, Biologie und Physik. Alle Texte und Zeichnungen sind eigener Inhalt. */
(function () {
  'use strict';
  const { image: I, lesson: L, textImage, theme } = window.TR, INK = theme.COLORS.text[0], GREEN = '#3f8f4f', BLUE = '#2f6fb0';
  const font = (x, size, bold) => { x.font = `${bold ? 700 : 400} ${size}px Andika, "Trebuchet MS", sans-serif`; };
  function board(w, h) { const c = I.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = x.strokeStyle = INK; x.lineCap = x.lineJoin = 'round'; x.textBaseline = 'middle'; return [c, x]; }
  // list: [Seite, [x, y, w, h] in Pixeln, Schritt]
  const masks = (list, size) => list.reduce((all, [slot, r, step]) => { const [w, h] = size[slot], k = L.addMask(all, slot, [r[0] / w, r[1] / h, r[2] / w, r[3] / h]); return k.masks.map(m => m.id === k.id ? { ...m, step } : m); }, []);
  const arrow = (x, a, b, dx, dy) => { const s = 16; x.beginPath(); x.moveTo(a - dx * s - dy * s * 0.6, b - dy * s - dx * s * 0.6); x.lineTo(a, b); x.lineTo(a - dx * s + dy * s * 0.6, b - dy * s + dx * s * 0.6); x.stroke(); };

  // ---------- Englisch ----------
  function english() {
    const text = 'Yesterday I walked to school.\n\nToday I am taking the bus.', at = s => ({ from: text.indexOf(s), to: text.indexOf(s) + s.length });
    const a = textImage(text, [at('walked'), at('am taking')], 0.8), W = 900, H = 520, [c, x] = board(W, H), y = 210;
    x.lineWidth = 6; x.beginPath(); x.moveTo(40, y); x.lineTo(850, y); x.stroke(); arrow(x, 850, y, 1, 0);
    x.textAlign = 'center'; font(x, 34); x.fillText('past', 230, 60); x.fillText('now', 610, 60);
    x.lineWidth = 3; x.setLineDash([4, 10]); x.beginPath(); x.moveTo(610, 90); x.lineTo(610, y - 26); x.stroke(); x.setLineDash([]);
    for (const [px, word] of [[230, 'yesterday'], [610, 'today']]) { x.beginPath(); x.arc(px, y, 16, 0, 7); x.fillStyle = BLUE; x.fill(); x.fillStyle = INK; font(x, 52, true); x.fillText(word, px, y + 100); }
    font(x, 34); x.fillText('finished', 230, y + 200); x.fillText('happening', 610, y + 200);
    const b = masks([['B', [90, y + 55, 280, 90], 1], ['B', [470, y + 55, 280, 90], 3]], { B: [W, H] });
    return { kind: 'compare', slots: { A: { image: a.image, titleKey: 'enA' }, B: { image: c, titleKey: 'enB' } }, masks: [...a.masks.map((m, i) => ({ ...m, step: i ? 4 : 2 })), ...b],
      prompts: ['en0', 'en1', 'en2', 'en3', 'en4'], staggered: false };
  }

  // ---------- Biologie ----------
  function cell(de) {
    const W = 1000, H = 640, [c, x] = board(W, H), n = de ? ['Zellwand', 'Zellkern', 'Chloroplast'] : ['Cell wall', 'Nucleus', 'Chloroplast'];
    const shape = inset => { x.beginPath(); x.roundRect ? x.roundRect(40 + inset, 60 + inset, 520 - 2 * inset, 520 - 2 * inset, 70 - inset) : x.rect(40 + inset, 60 + inset, 520 - 2 * inset, 520 - 2 * inset); };
    shape(0); x.fillStyle = '#b9d59a'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#5c8740'; x.stroke();
    shape(26); x.fillStyle = '#eef6df'; x.fill(); x.lineWidth = 3; x.stroke();
    x.beginPath(); x.ellipse(275, 345, 150, 135, 0.15, 0, 7); x.fillStyle = '#d6eaf5'; x.fill(); x.strokeStyle = '#8fb9d1'; x.stroke();
    x.beginPath(); x.arc(445, 215, 58, 0, 7); x.fillStyle = '#d9bfe0'; x.fill(); x.strokeStyle = '#8a5f98'; x.lineWidth = 4; x.stroke(); x.beginPath(); x.arc(455, 208, 18, 0, 7); x.fillStyle = '#8a5f98'; x.fill();
    for (const [a, b, r] of [[150, 150, 0.3], [280, 135, -0.1], [120, 470, -0.7], [330, 525, 0.1], [475, 430, 1.2]]) {
      x.save(); x.translate(a, b); x.rotate(r); x.beginPath(); x.ellipse(0, 0, 46, 24, 0, 0, 7); x.fillStyle = GREEN; x.fill(); x.strokeStyle = '#25602f'; x.lineWidth = 3; x.stroke();
      x.strokeStyle = '#a7d59e'; for (const k of [-20, 0, 20]) { x.beginPath(); x.moveTo(k, -11); x.lineTo(k, 11); x.stroke(); } x.restore();
    }
    x.strokeStyle = x.fillStyle = INK; x.lineWidth = 3; x.textAlign = 'left'; const rows = [[548, 110, 100], [495, 235, 250], [490, 440, 440]];
    rows.forEach(([a, b, ly], i) => { x.beginPath(); x.moveTo(a, b); x.lineTo(655, ly); x.stroke(); x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); font(x, 48, true); x.fillText(n[i], 680, ly); });
    return [c, rows.map(r => [664, r[2] - 42, 326, 84])];
  }
  function biology(de) {
    const [a, ra] = cell(de), W = 900, H = 640, [b, x] = board(W, H), f = de ? ['gibt der Zelle Stabilität', 'steuert viele Zellvorgänge', 'betreibt Fotosynthese'] : ['gives the cell stability', 'controls many cell processes', 'carries out photosynthesis'];
    const rb = f.map((t, i) => { const y = 120 + i * 200; font(x, 48, true); x.fillText(String(i + 1), 24, y); font(x, 50); x.fillText(t, 100, y); return [84, y - 46, 796, 92]; });
    return { kind: 'compare', slots: { A: { image: a, titleKey: 'bioA' }, B: { image: b, titleKey: 'bioB' } }, prompts: ['bio0', 'bio1', 'bio1', 'bio2'], staggered: true,
      masks: masks([...ra.map((r, i) => ['A', r, i + 1]), ...rb.map((r, i) => ['B', r, i + 1])], { A: [a.width, a.height], B: [W, H] }) };
  }
  function photosynthesis(de) {
    const text = de ? 'Bei der Fotosynthese entstehen aus Kohlenstoffdioxid und Wasser mithilfe von Licht Glucose und Sauerstoff.' : 'In photosynthesis, carbon dioxide and water are turned into glucose and oxygen with the help of light.';
    const words = de ? ['Fotosynthese', 'Kohlenstoffdioxid', 'Glucose', 'Sauerstoff'] : ['photosynthesis', 'carbon dioxide', 'glucose', 'oxygen'];
    return { text, gaps: words.map(w => ({ from: text.indexOf(w), to: text.indexOf(w) + w.length })), prompts: ['bio3'] };
  }

  // ---------- Physik ----------
  function physics(de) {
    const W = 900, H = 700, [a, x] = board(W, H), [b, g] = board(W, H), row = 110, top = 70;
    x.textAlign = 'center'; x.lineWidth = 3; font(x, 42, true); x.fillText(de ? 'Zeit in s' : 'Time in s', 260, top + row / 2); x.fillText(de ? 'Weg in m' : 'Distance in m', 640, top + row / 2);
    [0, 1, 2, 3].forEach(t => { font(x, 56); x.fillText(String(t), 260, top + row * (t + 1.5)); x.fillText(String(2 * t), 640, top + row * (t + 1.5)); });
    for (let i = 0; i <= 5; i++) { x.beginPath(); x.moveTo(70, top + i * row); x.lineTo(830, top + i * row); x.stroke(); } for (const k of [70, 450, 830]) { x.beginPath(); x.moveTo(k, top); x.lineTo(k, top + 5 * row); x.stroke(); }
    const ox = 130, oy = 590, sx = 200, sy = 75, X = t => ox + t * sx, Y = s => oy - s * sy; g.textAlign = 'center';
    g.strokeStyle = '#d3dbe2'; g.lineWidth = 2; for (let t = 1; t <= 3; t++) { g.beginPath(); g.moveTo(X(t), oy); g.lineTo(X(t), Y(6.6)); g.stroke(); } for (let s = 1; s <= 6; s++) { g.beginPath(); g.moveTo(ox, Y(s)); g.lineTo(X(3.5), Y(s)); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(ox, Y(6.9)); g.lineTo(ox, oy); g.lineTo(X(3.7), oy); g.stroke(); arrow(g, ox, Y(6.9), 0, -1); arrow(g, X(3.7), oy, 1, 0);
    font(g, 36); for (let t = 0; t <= 3; t++) g.fillText(String(t), X(t), oy + 36); for (const s of [2, 4, 6]) g.fillText(String(s), ox - 34, Y(s));
    font(g, 34, true); g.fillText(de ? 'Zeit in s' : 'Time in s', X(3.1), oy + 82); g.textAlign = 'left'; g.fillText(de ? 'Weg in m' : 'Distance in m', ox + 26, Y(6.9) + 4);
    g.fillStyle = BLUE; [0, 1, 2, 3].forEach(t => { g.beginPath(); g.arc(X(t), Y(2 * t), 15, 0, 7); g.fill(); });
    // Der Streifen deckt die ganze Höhe ab, damit seine Lage den Wert nicht verrät.
    return { kind: 'compare', slots: { A: { image: a, titleKey: 'phA' }, B: { image: b, titleKey: 'phB' } }, prompts: ['ph0', 'ph1'], staggered: true,
      masks: masks([['A', [458, top + 3 * row + 8, 364, row - 16], 1], ['B', [X(2) - 55, Y(6.3), 110, oy - 8 - Y(6.3)], 1]], { A: [W, H], B: [W, H] }) };
  }
  Object.assign(window.TR.examples, {
    english: () => [english()],
    biology: lang => [biology(lang === 'de'), photosynthesis(lang === 'de')],
    physics: lang => [physics(lang === 'de')]
  });
})();
