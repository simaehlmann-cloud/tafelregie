/* Versuch zur getrennten Ausgabe.
   Zwei Wege: natives Cordova-Plugin (iPad, iPhone, Android) oder zweites Browserfenster (nur Computer).
   Die Zweitanzeige bekommt ausschließlich fertige Bilder, nie Masken, Originale oder Texte.

   Zustände: none → connecting → testing → confirmed
   „confirmed“ gibt es nur, wenn die Lehrkraft die Prüfzahl vom Klassenbildschirm richtig nennt.
   Auch danach bleibt die Klassenanzeige neutral, bis „Zeigen“ getippt wird. */
(function () {
  'use strict';
  const W = 1920, H = 1080;
  let status = 'none', reason = '', kind = '', seq = 0, code = 0, win = null, beat = 0, wait = 0;
  let listener = () => {};
  const native = () => window.cordova && window.TafelRegieDisplay;
  const origin = () => /^https?:/.test(location.protocol) && location.origin !== 'null' ? location.origin : '*';

  function set(next, why) {
    status = next; reason = why || '';
    listener({ status, reason, code, kind });
  }
  function post(msg, transfer) {
    if (win && !win.closed) win.postMessage({ tafelregie: 1, ...msg }, origin(), transfer || []);
  }
  function drop(why) {
    clearInterval(beat); clearTimeout(wait);
    seq++;
    if (kind === 'window') { post({ type: 'neutral', seq }); if (win && !win.closed) win.close(); win = null; }
    if (kind === 'native' && native()) window.TafelRegieDisplay.close();
    kind = '';
    if (status !== 'none') set('none', why);
  }
  function ready() {
    clearTimeout(wait);
    code = 10 + Math.floor(Math.random() * 90);
    set('testing');
    const cv = window.TR.image.canvas(W, H);
    window.TR.render.neutral(cv, String(code));
    send(cv, true);
  }
  function connect() {
    drop();
    set('connecting');
    if (native()) {
      kind = 'native';
      window.TafelRegieDisplay.connect(e => {
        if (e.state === 'connected' && status === 'connecting') ready();
        else if (e.state === 'disconnected') { kind = ''; seq++; set('none', 'lost'); }
        else if (e.state === 'nodisplay') { kind = ''; set('none', 'nodisplay'); }
      }, () => { kind = ''; set('none', 'unsupported'); });
      wait = setTimeout(() => { if (status === 'connecting') drop('nodisplay'); }, 6000);
      return;
    }
    kind = 'window';
    try { win = window.open('klassenbildschirm.html', 'tafelregie-klasse', 'popup,width=1000,height=600'); } catch (e) { win = null; }
    if (!win) { kind = ''; set('none', 'unsupported'); return; }
    wait = setTimeout(() => { if (status === 'connecting') drop('unsupported'); }, 6000);
    beat = setInterval(() => { if (!win || win.closed) drop('lost'); else post({ type: 'beat' }); }, 700);
  }
  window.addEventListener('message', e => {
    if (!win || e.source !== win || !e.data || e.data.tafelregie !== 1) return;
    if (e.data.type === 'ready' && status === 'connecting') ready();
    else if (e.data.type === 'ready' || e.data.type === 'closing' || e.data.type === 'lost') drop('lost');
  });
  function confirm(answer) {
    if (status !== 'testing') return false;
    neutral();
    if (answer !== code) { drop('wrong'); return false; }
    set('confirmed');
    return true;
  }
  /* Pixel gehen ohne Umweg über einen asynchronen Bildexport raus. So kann kein Bild eine spätere Pause
     überholen. (Mit toBlob gingen im Test vereinzelt Bilder verloren.) Der Empfänger prüft zusätzlich die Nummer. */
  function send(cv, isTest) {
    if (status !== 'confirmed' && !isTest) return;
    const my = ++seq;
    if (kind === 'native') {
      const data = cv.toDataURL('image/jpeg', 0.9);
      window.TafelRegieDisplay.frame(data.slice(data.indexOf(',') + 1), my);
      return;
    }
    const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.buffer;
    post({ type: 'frame', seq: my, w: cv.width, h: cv.height, px }, [px]);
  }
  // Lage des Laserpunkts als Anteil des Klassenbilds, -1 löscht ihn. „neutral“ löscht ihn auf der Gegenseite ebenfalls.
  function laser(x, y) {
    if (status !== 'confirmed') return;
    if (kind === 'native') window.TafelRegieDisplay.laser(x, y);
    else post({ type: 'laser', x, y });
  }
  function neutral() {
    seq++;
    if (kind === 'native' && native()) window.TafelRegieDisplay.neutral(seq);
    else post({ type: 'neutral', seq });
  }
  window.TR.output = { W, H, connect, confirm, send, laser, neutral, close: () => drop(),
    // Ein neuer Tab statt eines Fensters (iPad-Browser) verdeckt die Lehreransicht: kein brauchbarer Klassenbildschirm.
    abort: () => { if (kind === 'window') drop('unsupported'); }, onChange: f => { listener = f; }, get status() { return status; } };
})();
