/* Schablone ohne Schülerbild: nur Flächen, Gruppen und Reihenfolge. Keine Bilder, Texte, Namen oder Aufdeckzustände. */
(function (root) {
  'use strict';
  const S = root.TR && root.TR.lesson || require('./lesson.js');
  const round = v => Math.round(v * 1e4) / 1e4, KEY = 'schablonen', MAX = 12;
  function make(masks, staggered) {
    const ids = new Map(masks.map((m, i) => [m.id, 'm' + (i + 1)]));
    const slots = ['A', 'B', 'C'].filter(s => masks.some(m => m.slot === s));
    return { schemaVersion: 1, layout: slots.length > 1 ? 'sideBySide' : 'single', slots,
      masks: masks.map(m => ({ id: ids.get(m.id), slot: m.slot, rect: m.rect.map(round), ...(m.shape === 'free' ? { shape: 'free', pts: m.pts.map(p => p.map(round)) } : m.shape ? { shape: m.shape } : {}) })),
      steps: [...new Set(masks.map(m => m.step))].sort((a, b) => a - b).map((n, i) =>
        ({ id: 's' + (i + 1), members: masks.filter(m => m.step === n).map(m => ids.get(m.id)), mode: staggered ? 'staggered' : 'parallel' })) };
  }
  // Prüft Version, Größen, Verweise und eindeutige IDs. Unbekannte Felder fallen weg. null = ungültig.
  function read(t) {
    try {
      if (t.schemaVersion !== 1 || !t.masks.length || t.masks.length > 200) return null;
      const seen = new Map(), masks = [];
      for (const m of t.masks) {
        const [x, y, w, h] = m.rect;
        if (typeof m.id !== 'string' || seen.has(m.id) || !['A', 'B', 'C'].includes(m.slot) || m.rect.length !== 4 || !m.rect.every(Number.isFinite) || !S.goodShape(m)) return null;
        if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1.001 || y + h > 1.001) return null;
        seen.set(m.id, m);
      }
      const used = new Set();
      t.steps.forEach((s, i) => { for (const id of s.members) {
        const m = seen.get(id); if (!m || used.has(id)) throw new Error('ref');
        used.add(id); masks.push({ slot: m.slot, rect: [...m.rect], ...S.shapeOnly(m), step: i + 1 });
      } });
      if (used.size !== seen.size) return null;
      return { masks, staggered: t.steps.every(s => s.mode === 'staggered'), slots: ['A', 'B', 'C'].filter(s => masks.some(m => m.slot === s)), steps: t.steps.length };
    } catch (e) { return null; }
  }
  const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)) || []; return Array.isArray(l) ? l.filter(read) : []; } catch (e) { return []; } };
  // true erst nach erfolgreichem Schreiben
  function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); return true; } catch (e) { return false; } }
  const api = { make, read, load, save: t => store([...load(), t]), remove: i => store(load().filter((_, k) => k !== i)) };
  root.TR = root.TR || {}; root.TR.template = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
