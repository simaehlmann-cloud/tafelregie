// Kontraste der Farben, hell und dunkel (WCAG: Text mindestens 4,5 : 1)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const noop = () => {}, window = {};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../www/js/core/theme.js'), 'utf8'), { window, matchMedia: () => ({ matches: false, addEventListener: noop }),
  MutationObserver: class { observe() {} }, document: { documentElement: { dataset: {}, style: { setProperty: noop } } } });
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const c = window.TR.theme.COLORS;
test('Kontraste', () => {
  for (const d of [0, 1]) for (const [a, b] of [['ink', 'bg'], ['ink', 'card'], ['soft', 'bg'], ['soft', 'card'], ['accent', 'bg'], ['headink', 'head'], ['primink', 'prim'], ['text', 'mask']])
    assert.ok(ratio(c[a][d], c[b][d]) >= 4.5, `${a} auf ${b} (${d ? 'dunkel' : 'hell'}): ${ratio(c[a][d], c[b][d]).toFixed(2)}`);
  assert.ok(ratio('#ffffff', c.brand[0]) >= 4.5);
});
test('Kräftige Abdeckungen', () => { const s = window.TR.theme.STRONG; assert.ok(ratio(c.text[0], s.mask) >= 4.5); assert.ok(ratio(s.mask, '#ffffff') > ratio(c.mask[0], '#ffffff')); assert.ok(ratio(s.edge, '#ffffff') >= 4.5); });
