// Runde und freie Abdeckungen: Geometrie, Zuschneiden, Drehen, Schablone, Markierungen
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../www/js/core/lesson.js'), V = require('../www/js/core/template.js');
const round = { rect: [0.2, 0.2, 0.4, 0.4], shape: 'round' }, L_SHAPE = { rect: [0.1, 0.1, 0.8, 0.8], shape: 'free', pts: [[0, 0], [0.3, 0], [0.3, 0.7], [1, 0.7], [1, 1], [0, 1]] };
const grid = []; for (let i = 1; i < 60; i++) for (let k = 1; k < 60; k++) grid.push([i / 60 + 0.0013, k / 60 + 0.0017]);
test('Kreis deckt innen, nicht in den Ecken', () => { assert.ok(L.covers(round, 0.4, 0.4)); assert.ok(L.covers(round, 0.21, 0.4)); assert.ok(!L.covers(round, 0.22, 0.22)); });
test('Freie Form mit Einbuchtung, Nummer sitzt in der Fläche', () => { assert.ok(L.covers(L_SHAPE, 0.2, 0.3)); assert.ok(!L.covers(L_SHAPE, 0.6, 0.3)); const a = L.anchor(L_SHAPE); assert.ok(L.covers(L_SHAPE, a.x, a.y)); });
test('Fast runde Ellipse wird Kreis, langgezogene bleibt', () => {
  const k = L.drawn('round', [[0.2, 0.2], [0.5, 0.55]], 4 / 3).rect; assert.ok(Math.abs(k[2] * 4 / 3 - k[3]) < 1e-9); assert.deepEqual(L.drawn('round', [[0.2, 0.2], [0.8, 0.3]], 1).rect.map(v => +v.toFixed(6)), [0.2, 0.2, 0.6, 0.1]);
});
test('Strich ohne Fläche ist zu klein', () => { const k = L.drawn('free', [[0.1, 0.1], [0.5, 0.5], [0.9, 0.9]], 1); assert.equal(L.addMask([], 'A', k.rect, k).id, null); });
for (const [name, m] of [['Kreis', round], ['frei', L_SHAPE]]) {
  const masks = L.addMask([], 'A', m.rect, m).masks;
  test(`Zuschneiden legt nichts frei (${name})`, () => { for (const crop of [[0.3, 0.25, 0.5, 0.6], [0, 0, 0.35, 0.9], [0.15, 0.15, 0.7, 0.7], [0.05, 0.05, 0.9, 0.9]]) {
    const out = L.cropMasks(masks, 'A', crop); let n = 0;
    for (const [x, y] of grid) { const u = (x - crop[0]) / crop[2], v = (y - crop[1]) / crop[3]; if (u < 0.001 || u > 0.999 || v < 0.001 || v > 0.999 || !L.covers(m, x, y)) continue; n++; assert.ok(out.some(k => L.covers(k, u, v)), `${crop} bei ${x}, ${y}`); } assert.ok(n > 20);
  } });
  test(`Drehen und Geradeziehen decken dieselben Stellen (${name})`, () => {
    const r = L.rotateMasks(masks, 'A')[0]; for (const [x, y] of grid) assert.equal(L.covers(r, 1 - y, x), L.covers(m, x, y));
    const quad = [[0.05, 0.08], [0.95, 0.03], [0.02, 0.97], [0.98, 0.9]], w = L.warpMasks(masks, 'A', quad)[0], { from } = L.quadMap(quad); for (const [x, y] of grid) { const p = from(x, y); if (p.every(v => v > 0 && v < 1) && L.covers(m, x, y)) assert.ok(L.covers(w, ...p), `${x} ${y}`); }
  });
  test(`Schablone behält die Form (${name})`, () => { const t = V.read(JSON.parse(JSON.stringify(V.make(masks, false)))); assert.equal(t.masks[0].shape, m.shape); for (const [x, y] of grid) if (L.covers({ ...m, rect: [m.rect[0] + 0.002, m.rect[1] + 0.002, m.rect[2] - 0.004, m.rect[3] - 0.004] }, x, y)) assert.ok(L.covers(t.masks[0], x, y)); });
}
test('Kaputte Formen werden abgelehnt', () => { for (const k of [{ shape: 'x' }, { shape: 'free' }, { shape: 'free', pts: [[0, 0], [1, 1]] }, { shape: 'free', pts: [[0, 0], [1, 2], [0, 1]] }]) assert.ok(!L.goodShape(k)); assert.ok(L.goodShape({})); });
test('Markierungen: prüfen und mitdrehen', () => {
  const k = { slot: 'A', kind: 'arrow', color: 'red', w: 0, pts: [[0.1, 0.2], [0.5, 0.2]] }; assert.ok(L.goodMark(k)); for (const bad of [{ kind: 'x' }, { color: 'url(x)' }, { pts: [] }, { pts: [[0, NaN]] }, { w: '1' }]) assert.ok(!L.goodMark({ ...k, ...bad }));
  assert.deepEqual(L.mapMarks([k], 'A', (u, v) => [1 - v, u], 1)[0].pts, [[0.8, 0.1], [0.8, 0.5]]); assert.equal(L.mapMarks([k], 'A', (u, v) => [u + 2, v], 1).length, 0); assert.equal(L.mapMarks([k], 'B', () => [9, 9], 1)[0], k);
});
test('Langes Umfahren bleibt klein genug zum Speichern', () => { const pts = Array.from({ length: 6000 }, (_, i) => [0.5 + (0.1 + (i % 40) / 130) * Math.cos(i / 90), 0.5 + (0.1 + (i % 40) / 130) * Math.sin(i / 90)]), k = L.drawn('free', pts, 1); assert.ok(k.pts.length <= 300 && L.goodShape(k)); });

test('Eine Textzeile auf einem ganzen Blatt lässt sich verdecken', () => { const r = L.addMask([], 'A', [0.1, 0.4, 0.06, 0.009], { color: 'blue' }); assert.ok(r.id); assert.equal(r.masks[0].color, 'blue'); assert.ok(V.read(JSON.parse(JSON.stringify(V.make(r.masks, false)))).masks[0].color === 'blue'); });

const page = (lines, n, extra = {}) => Array.from({ length: n }, (_, i) => extra[i] || (lines.some(([a, b]) => i >= a && i < b) ? 0.2 : 0));
test('Spalte: eine Grenze zwischen je zwei Zeilen, lückenlos', () => { const at = L.rows(page([[10, 30], [50, 70], [90, 110]], 120)); assert.deepEqual(at.map(v => Math.round(v * 120)), [0, 40, 80, 120]); });
test('Spalte: Tabellenlinien, Umlautpunkte und Staub zählen nicht als Zeile', () => { const at = L.rows(page([[10, 13], [15, 32], [60, 80], [99, 100]], 120, { 45: 1, 46: 1 })); assert.equal(at.length, 3); assert.ok(at[1] * 120 > 32 && at[1] * 120 < 60); });
test('Spalte: ohne zwei Zeilen keine Teilung', () => { assert.equal(L.rows(page([], 100)), null); assert.equal(L.rows(page([[10, 30]], 100)), null); });
test('Mischen: andere Reihenfolge, Paare bleiben zusammen, Rückweg stellt alles her', () => {
  const base = [1, 2, 3, 4, 2].map((step, i) => ({ id: 'm' + i, slot: 'A', rect: [0, i / 10, 0.1, 0.05], step }));
  for (let k = 0; k < 50; k++) { let m = L.mix(base, Math.random); assert.ok(m.some((q, i) => q.step !== base[i].step)); assert.equal(m[1].step, m[4].step); assert.deepEqual(L.stepNumbers(m), [1, 2, 3, 4]); m = L.mix(m, Math.random); assert.deepEqual(L.stepsBack(m), base); }
  const more = L.addMask(L.mix(base, Math.random), 'A', [0.5, 0.5, 0.1, 0.1]).masks; assert.equal(L.stepsBack(more)[5].step, 5); assert.ok(!L.mixed(L.stepsBack(more))); assert.equal(L.mix(base.slice(0, 1), Math.random).length, 1);
});
