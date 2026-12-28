const test = require('node:test'), assert = require('node:assert/strict');
const Z = require('../www/js/core/cloze.js'), V = require('../www/js/core/template.js');
const bio = 'Bei der Fotosynthese entstehen aus Kohlenstoffdioxid und Wasser mithilfe von Licht Glucose und Sauerstoff.';
const cut = (t, g) => g.map(k => t.slice(k.from, k.to));
const pick = (t, ...list) => list.reduce((g, w) => Z.toggle(g, Z.words(t).find(k => t.slice(k.from, k.to) === w)), []);

test('Biologie-Beispiel ergibt vier Lücken, Satzzeichen bleibt sichtbar', () => {
  const g = pick(bio, 'Sauerstoff', 'Fotosynthese', 'Glucose', 'Kohlenstoffdioxid');
  assert.deepEqual(cut(bio, g), ['Fotosynthese', 'Kohlenstoffdioxid', 'Glucose', 'Sauerstoff']);
  const l = Z.layout(bio, g, 1000, s => s.length * 30, 130);
  assert.equal(l.pieces.at(-1).text, '.');
  assert.equal(new Set(l.pieces.filter(p => p.gap).map(p => p.w)).size, 1, 'gleich breit');
  assert.ok(l.pieces.every(p => p.x + p.w <= 1000.01 || p.x === 0));
});
test('Umlaute, Bindestrich, Zahlen und Wiederholungen', () => {
  const t = 'Über Öl: Öl und E-Mail, 3,5 m.';
  assert.deepEqual(cut(t, Z.words(t)), ['Über', 'Öl', 'Öl', 'und', 'E-Mail', '3,5', 'm']);
  const second = Z.toggle([], Z.words(t)[2]);
  assert.deepEqual(second, [{ from: 9, to: 11 }]);
});
test('Antippen löscht, Wortgruppe ersetzt berührte Lücken', () => {
  const t = 'eins zwei drei vier'; let g = pick(t, 'zwei', 'vier');
  g = Z.add(g, 0, 9); assert.deepEqual(cut(t, g), ['eins zwei', 'vier']);
  assert.deepEqual(cut(t, Z.toggle(g, Z.words(t)[0])), ['vier']);
});
test('Textänderung: Lücken rücken mit, veränderte entfallen', () => {
  const t = 'Der Hund bellt laut.', g = pick(t, 'Hund', 'laut');
  const u = 'Der Hund knurrt sehr laut.';
  assert.deepEqual(cut(u, Z.remap(t, u, g)), ['Hund', 'laut']);
  const v = 'Der Hunde bellt laut.';
  assert.deepEqual(cut(v, Z.remap(t, v, g)), ['laut']);
});
test('Zeilenumbrüche und Leerzeilen', () => {
  const l = Z.layout('a\nb\n\n\nc', [], 100, () => 10, 20);
  assert.deepEqual(l.pieces.map(p => p.line), [0, 1, 3]);
});
const masks = [{ id: 'x9', slot: 'A', rect: [0.1, 0.2, 0.3, 0.1], step: 1, geheim: 'Mia' }, { id: 'x10', slot: 'B', rect: [0.1, 0.4, 0.3, 0.1], step: 1 }, { id: 'x11', slot: 'A', rect: [0, 0, 1, 1], step: 2 }];
test('Schablone enthält nur Flächen und Schritte und lässt sich zurücklesen', () => {
  const t = V.make(masks, false), s = JSON.stringify(t);
  assert.ok(!/Mia|x9/.test(s)); assert.deepEqual(Object.keys(t), ['schemaVersion', 'layout', 'slots', 'masks', 'steps']);
  assert.deepEqual(V.read(JSON.parse(s)).masks, masks.map(({ slot, rect, step }) => ({ slot, rect, step })));
});
test('Ungültige Schablonen werden abgelehnt', () => {
  const bad = f => { const t = JSON.parse(JSON.stringify(V.make(masks, false))); f(t); assert.equal(V.read(t), null); };
  bad(t => { t.schemaVersion = 2; }); bad(t => { t.masks[0].rect[2] = 2; }); bad(t => { t.masks[1].id = t.masks[0].id; });
  bad(t => { t.steps[0].members[0] = 'fehlt'; }); bad(t => { t.steps.pop(); }); bad(t => { t.masks = null; }); assert.equal(V.read(null), null);
});
