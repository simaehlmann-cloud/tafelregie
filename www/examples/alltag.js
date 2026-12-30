/* Beispiele für den Alltag: Vokabeln, Lückentext, Wortarten, Kopfrechnen, Bilderrätsel. Alle Texte und Zeichnungen sind eigener Inhalt. */
(function () {
  'use strict';
  const { image: I, lesson: L, theme } = window.TR, INK = theme.COLORS.text[0];
  const font = (x, size, bold) => { x.font = `${bold ? 700 : 400} ${size}px Andika, "Trebuchet MS", sans-serif`; };
  function board(w, h) { const c = I.canvas(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = x.strokeStyle = INK; x.lineCap = x.lineJoin = 'round'; x.textBaseline = 'middle'; return [c, x]; }
  // list: [x, y, w, h] in Pixeln, dazu Farbe, Form und Schritt
  const covers = (list, W, H) => list.reduce((all, k) => { const r = L.addMask(all, 'A', [k.r[0] / W, k.r[1] / H, k.r[2] / W, k.r[3] / H], { color: k.color, ...(k.shape ? { shape: k.shape } : {}) }); return k.step ? r.masks.map(m => m.id === r.id ? { ...m, step: k.step } : m) : r.masks; }, []);

  function vocab(de) {
    const rows = [['das Fahrrad', 'bicycle'], ['die Küche', 'kitchen'], ['der Nachbar', 'neighbour'], ['das Frühstück', 'breakfast'], ['die Reise', 'journey'], ['der Regenschirm', 'umbrella'], ['die Brücke', 'bridge']], W = 1000, ROW = 88, TOP = 96, H = TOP + rows.length * ROW + 12, [c, x] = board(W, H);
    font(x, 40, true); x.fillText(de ? 'Deutsch' : 'German', 30, 50); x.fillText(de ? 'Englisch' : 'English', 530, 50);
    x.lineWidth = 3; x.beginPath(); x.moveTo(20, TOP - 8); x.lineTo(W - 20, TOP - 8); x.moveTo(500, 16); x.lineTo(500, H - 16); x.stroke(); x.lineWidth = 1; x.strokeStyle = '#b8c2bd'; font(x, 48);
    rows.forEach(([a, b], i) => { const y = TOP + (i + 0.5) * ROW; x.fillText(a, 30, y); x.fillText(b, 530, y); if (i) { x.beginPath(); x.moveTo(20, y - ROW / 2); x.lineTo(W - 20, y - ROW / 2); x.stroke(); } });
    return { kind: 'cover', image: c, masks: covers(rows.map((r, i) => ({ r: [514, TOP + i * ROW + 6, 466, ROW - 12], color: 'blue' })), W, H), question: de ? 'Wie heißt das Wort auf Englisch?' : 'What is the English word?' };
  }
  function water(de) {
    const text = de ? 'Die Sonne erwärmt das Wasser im Meer. Ein Teil davon verdunstet und steigt als Wasserdampf auf. In der Höhe ist es kühler, dort bilden sich Wolken. Als Regen oder Schnee fällt das Wasser wieder auf die Erde.'
      : 'The sun warms the water in the sea. Some of it evaporates and rises as water vapour. Higher up it is cooler, and clouds form there. The water falls back to the ground as rain or snow.';
    const words = de ? ['Sonne', 'verdunstet', 'Wasserdampf', 'Wolken', 'Regen'] : ['sun', 'evaporates', 'water vapour', 'clouds', 'rain'];
    return { kind: 'cloze', text, gaps: words.map(w => ({ from: text.indexOf(w), to: text.indexOf(w) + w.length })), bank: true, question: de ? 'Welches Wort passt in welche Lücke?' : 'Which word fits in which gap?' };
  }
  function words(de) {
    const W = 1200, H = 480, [c, x] = board(W, H), list = de ? [['Die'], ['kleine', 3], ['Katze', 1], ['jagt', 2], ['den'], ['bunten', 3], ['Ball', 1]] : [['The'], ['small', 3], ['cat', 1], ['chases', 2], ['the'], ['colourful', 3], ['ball', 1]], ink = ['', 'blue', 'red', 'green'], names = de ? ['', 'Nomen', 'Verb', 'Adjektiv'] : ['', 'noun', 'verb', 'adjective'];
    const strokes = [], hide = []; let size = 66; for (; size > 40; size -= 2) { font(x, size); if (x.measureText(list.map(k => k[0]).join(' ') + '.').width < W - 80) break; }
    let a = 40; const gap = x.measureText(' ').width;
    list.forEach(([w, kind], i) => { const n = x.measureText(w).width, s = i === list.length - 1 ? w + '.' : w; x.fillText(s, a, 90); x.fillText(s, a, 250); if (kind) { strokes.push({ slot: 'A', kind: 'area', color: ink[kind], w: 0.05, keep: true, pts: [[(a - 6) / W, 212 / H], [(a + n + 6) / W, 290 / H]] }); hide.push({ r: [a - 9, 204, n + 18, 94], step: kind }); } a += n + gap; });
    font(x, 40); let b = 40; for (const k of [1, 2, 3]) { strokes.push({ slot: 'A', kind: 'area', color: ink[k], w: 0.05, keep: true, pts: [[b / W, 380 / H], [(b + 60) / W, 420 / H]] }); x.fillText(names[k], b + 78, 402); b += 150 + x.measureText(names[k]).width; }
    return { kind: 'cover', image: c, strokes, masks: covers(hide, W, H), question: de ? 'Welche Wortart hat jedes Wort?' : 'What part of speech is each word?' };
  }
  function mental(de) {
    const tasks = [['7 · 8', 56], ['9 · 6', 54], ['48 : 6', 8], ['25 · 4', 100], ['63 : 9', 7], ['12 · 5', 60], ['81 : 9', 9], ['15 · 3', 45]], W = 1200, H = 640, ROW = 150, [c, x] = board(W, H), hide = []; font(x, 64);
    tasks.forEach(([q, r], i) => { const a = 50 + (i % 2) * 600, y = 95 + (i >> 1) * ROW, s = (de ? q : q.replace('·', '×').replace(':', '÷')) + ' ='; x.fillText(s, a, y); x.fillText(String(r), a + 310, y); hide.push({ r: [a + 278, y - 60, 180, 120], shape: 'round', color: 'green' }); });
    return { kind: 'cover', image: c, masks: covers(hide, W, H), question: de ? 'Rechne im Kopf' : 'Work it out in your head' };
  }
  function puzzle(de) {
    const W = 1050, H = 700, [c, x] = board(W, H); x.fillStyle = '#cfe6f5'; x.fillRect(0, 0, W, 470); x.fillStyle = '#4f93bd'; x.fillRect(0, 470, W, 230);
    x.fillStyle = '#f6c945'; x.beginPath(); x.arc(890, 120, 62, 0, 7); x.fill();
    x.fillStyle = '#fff'; for (const [a, b, r] of [[150, 130, 44], [205, 110, 56], [265, 135, 42]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    x.strokeStyle = '#6b4a2f'; x.lineWidth = 14; x.beginPath(); x.moveTo(530, 80); x.lineTo(530, 480); x.stroke();
    x.fillStyle = '#fff'; x.strokeStyle = '#5c6b73'; x.lineWidth = 5; x.beginPath(); x.moveTo(515, 95); x.lineTo(515, 430); x.lineTo(290, 430); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#e4685d'; x.beginPath(); x.moveTo(548, 120); x.lineTo(548, 430); x.lineTo(760, 430); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#8a4f2b'; x.beginPath(); x.moveTo(250, 470); x.lineTo(810, 470); x.lineTo(730, 580); x.lineTo(330, 580); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = '#d5ecf8'; x.lineWidth = 6; for (const [a, b] of [[60, 610], [330, 640], [620, 625], [860, 585]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 35, b - 24, a + 70, b); x.quadraticCurveTo(a + 105, b + 24, a + 140, b); x.stroke(); }
    const order = [5, 1, 7, 8, 9, 3, 4, 6, 2], col = ['blue', 'orange', 'green', 'pink', 'violet', 'blue', 'green', 'pink', 'orange'], w = W / 3, h = H / 3;
    return { kind: 'cover', image: c, masks: covers(col.map((color, i) => ({ r: [(i % 3) * w, Math.floor(i / 3) * h, w, h], color, step: order[i] })), W, H), question: de ? 'Was ist auf dem Bild?' : 'What is in the picture?' };
  }
  window.TR.examples.samples = { vocab, water, words, mental, puzzle };
})();
