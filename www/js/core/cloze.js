/* Lückentext ohne DOM. Lücken sind Zeichenbereiche {from, to}, dadurch ist jede Fundstelle einzeln ansprechbar. */
(function (root) {
  'use strict';
  const WORD = /[\p{L}\p{N}]+(?:[-'’.,:][\p{L}\p{N}]+)*/gu;
  const words = text => [...text.matchAll(WORD)].map(m => ({ from: m.index, to: m.index + m[0].length }));
  const sort = g => [...g].sort((a, b) => a.from - b.from);
  // Neue Lücke ersetzt alle, die sie berührt.
  const add = (gaps, from, to) => sort([...gaps.filter(g => g.to <= from || g.from >= to), { from, to }]);
  function toggle(gaps, word) {
    const hit = gaps.find(g => g.from < word.to && g.to > word.from);
    return hit ? gaps.filter(g => g !== hit) : add(gaps, word.from, word.to);
  }
  // Nach einer Textänderung: Lücken davor bleiben, dahinter rücken sie mit, berührte entfallen.
  function remap(before, after, gaps) {
    let a = 0; const max = Math.min(before.length, after.length);
    while (a < max && before[a] === after[a]) a++;
    let z = 0; while (z < max - a && before[before.length - 1 - z] === after[after.length - 1 - z]) z++;
    const end = before.length - z, shift = after.length - before.length, now = words(after);
    return gaps.map(g => g.to <= a ? g : g.from >= end ? { from: g.from + shift, to: g.to + shift } : null)
      .filter(g => g && !now.some(w => (w.from < g.from && w.to > g.from) || (w.from < g.to && w.to > g.to)));
  }
  /* Umbruch mit gleich breiten Lücken: Die Breite verrät die Wortlänge nicht.
     measure(text) → Breite. Liefert Textstücke {x, line, w, text, gap}. */
  function layout(text, gaps, width, measure, minGap) {
    const gapW = Math.min(width, Math.max(minGap, ...gaps.map(g => measure(text.slice(g.from, g.to)) + minGap * 0.35)));
    const space = measure(' '), out = [];
    let x = 0, line = 0, chunk = [];
    const flush = () => {
      const w = chunk.reduce((s, c) => s + c.w, 0);
      if (x > 0 && x + w > width) { x = 0; line++; }
      for (const c of chunk) { out.push({ ...c, x, line }); x += c.w; }
      chunk = [];
    };
    const plain = part => {
      for (const p of part.split(/(\s+)/)) {
        if (!p) continue;
        if (!/^\s+$/.test(p)) { chunk.push({ text: p, w: measure(p), gap: 0 }); continue; }
        flush();
        const n = (p.match(/\n/g) || []).length;
        if (n) { line += Math.min(n, 2); x = 0; } else if (x > 0) x += space;
      }
    };
    let pos = 0;
    sort(gaps).forEach((g, i) => {
      plain(text.slice(pos, g.from));
      chunk.push({ text: text.slice(g.from, g.to).replace(/\s+/g, ' '), w: gapW, gap: i + 1 });
      pos = g.to;
    });
    plain(text.slice(pos)); flush();
    return { pieces: out, lines: line + 1 };
  }
  // Alphabetisch, damit die Reihenfolge nichts verrät
  const bank = (text, gaps) => gaps.map(g => text.slice(g.from, g.to).replace(/\s+/g, ' ')).sort((a, b) => a.localeCompare(b, 'de'));
  const api = { bank, words, add, toggle, remap, layout };
  root.TR = root.TR || {}; root.TR.cloze = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
