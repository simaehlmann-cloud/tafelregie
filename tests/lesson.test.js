const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../www/js/core/lesson.js');
const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} statt ${b}`));
function build(order) {
  let masks = []; const ids = [];
  order.split('').forEach((slot, i) => { const r = L.addMask(masks, slot, [0.1, 0.05 * (i + 1), 0.5, 0.04]); masks = r.masks; ids.push(r.id); });
  return { masks, ids };
}
const openSteps = (m, s) => m.filter(k => L.isOpen(s, k.id)).map(k => k.slot + k.step).sort().join(' ');

test('Masken koppeln sich in Zeichenreihenfolge, egal ob seitenweise oder abwechselnd', () => {
  for (const o of ['AABB', 'ABAB', 'BBAA']) {
    const { masks } = build(o);
    assert.equal(masks.map(m => m.slot + m.step).sort().join(' '), 'A1 A2 B1 B2', o);
  }
});
test('Zu kleine Fläche wird keine Maske', () => assert.equal(L.addMask([], 'A', [0, 0, 0.001, 0.2]).id, null));
test('Löschen schließt die Lücke in der Nummerierung', () => {
  const { masks, ids } = build('AAA');
  assert.deepEqual(L.removeMask(masks, ids[1]).map(m => m.step), [1, 2]);
});
test('Eine gelöschte Maske wird durch die nächste gezeichnete ersetzt', () => {
  const { masks, ids } = build('AABB');
  const r = L.addMask(L.removeMask(masks, ids[0]), 'A', [0, 0, 0.2, 0.2]);
  assert.equal(r.masks.at(-1).step, 1);
});
test('Schritte tauschen', () => {
  const { masks } = build('AAB');
  assert.equal(L.moveStep(masks, 1, 1).map(m => m.slot + m.step).join(' '), 'A2 A1 B2');
  assert.equal(L.moveStep(masks, 1, -1), masks);
});
test('Nächster Schritt öffnet gekoppelte Zeilen gemeinsam', () => {
  const { masks } = build('AABB');
  let s = L.next(masks, L.closed(), false);
  assert.equal(openSteps(masks, s), 'A1 B1');
  s = L.next(masks, s, false);
  assert.deepEqual(L.progress(masks, s), { total: 2, done: 2 });
  assert.equal(L.next(masks, s, false), s);
});
test('Versetzt: erst A, dann B', () => {
  const { masks } = build('BBAA');
  let s = L.next(masks, L.closed(), true);
  assert.equal(openSteps(masks, s), 'A1');
  s = L.next(masks, s, true);
  assert.equal(openSteps(masks, s), 'A1 B1');
});
test('Von Hand geöffnete Masken werden übersprungen, Zurück stellt den vorherigen Zustand her', () => {
  const { masks, ids } = build('AABB');
  let s = L.tap(masks, L.closed(), ids[1], false);
  assert.equal(openSteps(masks, s), 'A2 B2');
  s = L.next(masks, s, false);
  assert.equal(openSteps(masks, s), 'A1 A2 B1 B2');
  s = L.back(s); assert.equal(openSteps(masks, s), 'A2 B2');
  s = L.back(s); assert.equal(openSteps(masks, s), '');
  assert.equal(L.back(s), s);
});
test('Versetzt öffnet ein Tipp nur diese Fläche', () => {
  const { masks, ids } = build('AB');
  assert.equal(openSteps(masks, L.tap(masks, L.closed(), ids[1], true)), 'B1');
});
test('Nach „Neu verdecken“ holt Zurück keine Lösung hervor', () => {
  const { masks } = build('AB');
  const s = L.back(L.coverAll(L.revealAll(masks, L.closed())));
  assert.equal(s.open.length, 0);
});
test('Viermal drehen ergibt die Ausgangslage', () => {
  const r = [0.1, 0.2, 0.3, 0.15];
  near(L.rotateRect(r), [0.65, 0.1, 0.15, 0.3]);
  near(L.rotateRect(L.rotateRect(L.rotateRect(L.rotateRect(r)))), r);
});
test('Zuschneiden nimmt Masken mit, außerhalb liegende entfallen', () => {
  near(L.cropRect([0.5, 0.5, 0.25, 0.25], [0.5, 0.5, 0.5, 0.5]), [0, 0, 0.5, 0.5]);
  assert.equal(L.cropRect([0, 0, 0.2, 0.2], [0.5, 0.5, 0.5, 0.5]), null);
});
test('Verschieben bleibt im Bild, Zoom bleibt im Bild', () => {
  near(L.moveRect([0.5, 0.5, 0.4, 0.4], 1, -1), [0.6, 0, 0.4, 0.4]);
  assert.deepEqual(L.clampView({ scale: 2, cx: 0, cy: 1 }), { scale: 2, cx: 0.25, cy: 0.75 });
  assert.deepEqual(L.clampView({ scale: 0.3, cx: 0.9, cy: 0.1 }), { scale: 1, cx: 0.5, cy: 0.5 });
});

test('Gerade ziehen: Ecken, Umkehrung, ungültige Vierecke, Masken', () => {
  const L = require('../www/js/core/lesson.js'), assert = require('node:assert/strict'), q = [[0.25, 0.1], [0.85, 0.2], [0.125, 0.8], [0.9, 0.9]], { to, from } = L.quadMap(q), near = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, a + ' / ' + b);
  near(to(0, 0), q[0]); near(to(1, 0), q[1]); near(to(0, 1), q[2]); near(to(1, 1), q[3]);
  for (const p of [[0.3, 0.7], [0.9, 0.1]]) near(from(...to(...p)), p);
  const flat = [[0, 0], [1, 0], [0, 1], [1, 1]]; near(L.quadMap(flat).to(0.4, 0.6), [0.4, 0.6]);
  assert.equal(L.goodQuad(q), true); assert.equal(L.goodQuad([q[1], q[0], q[2], q[3]]), false); assert.equal(L.goodQuad([[0.1, 0.1], [0.12, 0.1], [0.1, 0.12], [0.12, 0.12]]), false);
  const r = L.warpRect([0.4, 0.4, 0.2, 0.1], q); assert.ok(r && r.every(v => v >= 0 && v <= 1)); assert.equal(L.warpRect([0, 0, 0.05, 0.05], q), null);
});
test('Oberflächentexte: gleiche Schlüssel in Deutsch und Englisch', () => {
  global.window = global.window || globalThis; const assert = require('node:assert/strict'), src = require('fs').readFileSync(__dirname + '/../www/js/core/i18n.js', 'utf8');
  const w = { TR: {} }; new Function('window', 'navigator', 'localStorage', src)(w, { language: 'de', languages: ['de'] }, { getItem: () => null, setItem() {} }); const { de, en } = w.TR.i18n.table; assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
});

test('Spalte: Zeile mit wenigen Oberlängen wie „l’escalier“ bleibt ganz', () => {
  const ink = [], put = (n, v) => { for (let i = 0; i < n; i++) ink.push(v); };
  for (let k = 0; k < 7; k++) { put(12, 0); if (k === 2) { put(7, 0.025); put(2, 0.015); put(18, 0.12); } else put(27, 0.1); }
  assert.equal(L.rows(ink).length, 8);
  // Zwei echte, eng stehende Zeilen bleiben zwei
  const tight = []; for (let k = 0; k < 5; k++) { for (let i = 0; i < 20; i++) tight.push(0.1); tight.push(0.008, 0.008); } assert.equal(L.rows(tight).length, 6);
});
