/* Empfänger der Zweitanzeige. Kennt nur drei Dinge: ein fertiges Bild, einen Laserpunkt darauf oder die neutrale Fläche. */
(function () {
  'use strict';
  const c = document.getElementById('c'), x = c.getContext('2d'), dot = document.getElementById('laser'), teacher = window.opener;
  let last = 0, beat = Date.now(), lost = false;
  const tell = type => { if (teacher && !teacher.closed) teacher.postMessage({ tafelregie: 1, type }, '*'); };
  function neutral() { c.hidden = dot.hidden = true; x.clearRect(0, 0, c.width, c.height); }
  addEventListener('message', e => {
    const d = e.data;
    if (e.source !== teacher || !d || d.tafelregie !== 1) return;
    beat = Date.now();
    if (d.type === 'beat') { if (lost) tell('lost'); return; }
    if (d.type === 'laser') {
      dot.hidden = c.hidden || !(d.x >= 0);
      const k = Math.min(innerWidth / c.width, innerHeight / c.height); // wie object-fit: contain
      dot.style.left = innerWidth / 2 + (d.x - 0.5) * c.width * k + 'px'; dot.style.top = innerHeight / 2 + (d.y - 0.5) * c.height * k + 'px';
      return;
    }
    if (d.seq <= last) return;
    last = d.seq;
    if (d.type === 'neutral') return neutral();
    if (d.type !== 'frame') return;
    if (lost) return;
    c.width = d.w; c.height = d.h;
    x.putImageData(new ImageData(new Uint8ClampedArray(d.px), d.w, d.h), 0, 0);
    c.hidden = false;
  });
  // Ohne Lebenszeichen der Lehrkraft wird die Anzeige neutral.
  setInterval(() => { if (!lost && Date.now() - beat > 3000) { lost = true; last = Infinity; neutral(); } }, 500);
  addEventListener('pagehide', () => tell('closing'));
  tell('ready');
})();
