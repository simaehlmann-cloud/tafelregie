/* Matheszene Klasse 7: zwei gültige Wege für 4(x + 3) = 28. Eigener Inhalt. */
(function () {
  'use strict';
  const W = 900, LINE = 150, TOP = 20;
  const rows = {
    A: ['4(x + 3) = 28', '4x + 12 = 28', '4x = 16', 'x = 4'],
    B: ['4(x + 3) = 28', 'x + 3 = 7', 'x = 4', { de: 'Probe: 4 · (4 + 3) = 28', en: 'Check: 4 · (4 + 3) = 28' }],
    // Erfundener Fehler: Die 4 wurde nur mit x multipliziert.
    C: ['4(x + 3) = 28', '4x + 3 = 28', '4x = 25', 'x = 6,25']
  };
  const H = TOP * 2 + LINE * 4;
  function draw(list, lang) {
    const c = window.TR.image.canvas(W, H), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = window.TR.theme.now.text; x.textBaseline = 'middle';
    list.forEach((t, i) => {
      x.font = '400 70px Andika, "Trebuchet MS", sans-serif';
      x.fillText(typeof t === 'string' ? (lang === 'en' ? t.replace(',', '.') : t) : t[lang], 30, TOP + LINE * (i + 0.5));
    });
    return c;
  }
  window.TR.examples = window.TR.examples || {};
  window.TR.examples.math = function (lang) {
    let masks = [];
    for (const slot of ['A', 'B']) for (let i = 1; i <= 3; i++) {
      masks = window.TR.lesson.addMask(masks, slot, [0.012, (TOP + LINE * i + 14) / H, 0.976, (LINE - 28) / H]).masks;
    }
    return { slots: { A: { image: draw(rows.A, lang), titleKey: 'mathA' }, B: { image: draw(rows.B, lang), titleKey: 'mathB' }, C: { image: draw(rows.C, lang), titleKey: 'mathC' } },
      masks, promptKeys: ['math0', 'math1', 'math2', 'math3'] };
  };
})();
