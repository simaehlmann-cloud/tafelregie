/* Farben an einer Stelle. Je Wert [hell, dunkel]. Klassenbild (mask, edge, text, brand) ist in hell und dunkel gleich.
   Helligkeit wird hier aufgelöst statt mit light-dark(), das ältere iPads nicht kennen. */
(function () {
  'use strict';
  const same = c => [c, c];
  const COLORS = { brand: same('#1d4237'), text: same('#15241f'), mask: same('#f8bd8f'), edge: same('#cf834a'), pen: same('#c4124e'),
    head: ['#1d4237', '#16332b'], headink: same('#ffffff'), bg: ['#f7f9f6', '#0f1f1a'], ink: ['#15241f', '#eef4ef'], soft: ['#52645c', '#a9bdb3'],
    line: ['#cbd6cf', '#3b5a4e'], grid: ['#e5ece7', '#152b24'], card: ['#ffffff', '#19342b'], accent: ['#1d6b52', '#86d3b4'], prim: ['#1d4237', '#bfe8d6'], primink: ['#ffffff', '#12241d'] };
  // Markierungen: [Linie, durchscheinende Farbe für Textmarker und Farbfläche], für Hell und Dunkel gleich
  const INK = { red: ['#c4124e', '#ff9ec4'], blue: ['#0b57c9', '#93d7ff'], green: ['#0a7a3c', '#9cf08a'], yellow: ['#c25700', '#ffe54a'], violet: ['#6b2fb3', '#d3b3ff'] };
  // Weitere Farben für Abdeckungen: [Fläche, Rand, kräftige Fläche]. Schrift darauf ist immer dunkel.
  const TAPE = { blue: ['#a9cdf2', '#3f78b5', '#6fa8e8'], green: ['#a8dcae', '#3f8f52', '#6cc67a'], pink: ['#f5b3c8', '#bf5579', '#ee7fa4'], violet: ['#cdbcf0', '#7a5fc0', '#a98be6'], grey: ['#cfd4d1', '#6f7a75', '#a7b0ab'] };
  // → [Fläche, Rand] in der gewählten Kräftigkeit
  const tape = c => TAPE[c] ? (strong ? [TAPE[c][2], STRONG.edge] : TAPE[c]) : [now.mask, now.edge];
  const root = document.documentElement, dark = matchMedia('(prefers-color-scheme: dark)'), now = {};
  // Kräftige Abdeckungen für schwache Beamer, dunkler Rand
  const STRONG = { mask: '#f2994a', edge: '#15241f' }; let strong = false;
  let changed = () => {};
  function apply() {
    const d = root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches;
    root.style.colorScheme = d ? 'dark' : 'light';
    for (const [k, v] of Object.entries(COLORS)) { now[k] = strong && STRONG[k] || v[d ? 1 : 0]; root.style.setProperty('--' + k, now[k]); }
    changed();
  }
  dark.addEventListener('change', apply);
  const watch = new MutationObserver(apply); watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  window.TR = window.TR || {};
  window.TR.theme = { tape, COLORS, INK, STRONG, now, get strong() { return strong; }, set strong(v) { if (v !== strong) { strong = v; apply(); } }, onChange: f => { changed = f; } };
  apply();
})();
