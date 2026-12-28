/* Setzt einen Lückentext als Bild samt Masken. Danach gilt derselbe Weg wie für Fotos: aufdecken, zoomen, ausgeben. */
(function () {
  'use strict';
  const { cloze: Z, lesson: L } = window.TR, SIZE = 62, LINE = 104, PAD = 24, FONT = `400 ${SIZE}px Andika, "Trebuchet MS", sans-serif`;
  window.TR.textImage = function (text, gaps, ratio) {
    const probe = window.TR.image.canvas(1, 1).getContext('2d'); probe.font = FONT;
    const measure = s => probe.measureText(s).width;
    let W, plan, H;
    for (W of [ratio ? 860 : 1000, 1250, 1500, 1800, 2200, 2700]) { plan = Z.layout(text, gaps, W - 2 * PAD, measure, 130); H = plan.lines * LINE + 2 * PAD; if (H < W * (ratio || 0.5)) break; }
    const c = window.TR.image.canvas(W, H), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.font = FONT; x.textBaseline = 'middle'; x.fillStyle = window.TR.theme.COLORS.text[0];
    let masks = [];
    for (const p of plan.pieces) {
      const left = PAD + p.x, mid = PAD + (p.line + 0.5) * LINE;
      if (!p.gap) { x.fillText(p.text, left, mid); continue; }
      const w = measure(p.text), k = Math.min(1, (p.w - 16) / w);
      x.save(); x.translate(left + (p.w - w * k) / 2, mid); x.scale(k, k); x.fillText(p.text, 0, 0); x.restore();
      x.fillRect(left + 6, mid + LINE * 0.36, p.w - 12, 3);
      masks = L.addMask(masks, 'A', [(left + 4) / W, (mid - LINE * 0.43) / H, (p.w - 8) / W, LINE * 0.86 / H]).masks;
    }
    return { image: c, masks };
  };
})();
