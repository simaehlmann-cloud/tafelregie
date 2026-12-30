/* Symbole der Knopfleisten als SVG-Pfade, 24 x 24. Beschriftung steht immer daneben oder darunter. */
(function () {
  'use strict';
  const P = {
    cover: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="6.5" y="9" width="11" height="6" fill="currentColor" stroke="none"/>',
    tools: '<rect x="4" y="4" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1"/>',
    bulb: '<path d="M9 18h6M10 21h4M8.500 15c-2-1.500-3-3.200-3-5.500a6.500 6.500 0 0113 0c0 2.300-1 4-3 5.500z"/>',
    bin: '<path d="M4 7h16M9.500 7V4h5v3M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/>',
    spot: '<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity=".35"/><rect x="8" y="9" width="8" height="5" fill="none"/>',
    read: '<path d="M4 5h16M4 19h16" stroke-dasharray="2 3"/><rect x="3" y="9" width="18" height="6"/>',
    swipe: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 3v18M8.500 10l-2 2 2 2M15.500 10l2 2-2 2"/>',
    rect: '<rect x="3.500" y="6" width="17" height="12"/>',
    round: '<circle cx="12" cy="12" r="8"/>',
    free: '<path d="M5 8c2-5 7-2 9-3s6 2 5 6 2 5-1 8-6-1-9 1-6-2-5-5-1-4 1-7z"/>',
    marker: '<path d="M3 21h18" stroke-width="3.500"/><path d="M8 13l7.500-9.500 4 3.200L12 16l-4.500 1z"/>',
    area: '<rect x="3" y="7" width="18" height="10" rx="1" fill="currentColor" fill-opacity=".35" stroke-dasharray="3 2.500"/>',
    ring: '<ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M9 12h6"/>',
    arrow: '<path d="M4 19L19 5M10 5h9v9"/>',
    pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
    laser: '<circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    aids: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 8v5M8 10.5h5"/>',
    full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
    small: '<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>',
    again: '<path d="M4 12a8 8 0 108-8H6"/><path d="M9.5.8L6 4l3.500 3.300"/>',
    back: '<path d="M9 6l-5 5 5 5"/><path d="M4 11h10a5 5 0 010 10h-2"/>',
    pause: '<g fill="currentColor" stroke="none"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></g>',
    show: '<path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor"/>',
    photo: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.500 7L10 4h4l1.500 3"/><circle cx="12" cy="13.500" r="3.500"/>',
    gallery: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="1.800"/><path d="M4 18l5.500-5 4 3.500 3-2.500 4.500 4"/>',
    crop: '<path d="M7 2v15h15M2 7h15v15"/>',
    warp: '<path d="M6 5l13-1 1 16-16-2z"/><g fill="currentColor" stroke="none"><circle cx="6" cy="5" r="2"/><circle cx="19" cy="4" r="2"/><circle cx="20" cy="20" r="2"/><circle cx="4" cy="18" r="2"/></g>',
    redact: '<path d="M4 6h16M4 18h9"/><rect x="3" y="9.500" width="18" height="5" fill="currentColor" stroke="none"/>',
    undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 010 11H9"/>',
    rotate: '<path d="M20 12a8 8 0 11-2.500-5.800"/><path d="M20 3v4.500h-4.500"/>',
    tone: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 010 16z" fill="currentColor"/>',
    save: '<path d="M12 3v12M7.500 10.500L12 15l4.500-4.500M4 20h16"/>',
    sheet: '<path d="M6 3h8l4 4v14H6z"/><path d="M9 12h6M9 16h6"/>',
    end: '<path d="M6 6l12 12M18 6L6 18"/>',
    settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.700"/><circle cx="8" cy="17" r="2.700"/>',
    text: '<path d="M5 6h14M12 6v13"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    masks: '<rect x="3" y="4" width="18" height="5"/><rect x="3" y="12" width="11" height="5"/><path d="M17 17l4 4M17 14.500V21"/>'
  };
  window.TR = window.TR || {};
  window.TR.icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
})();
