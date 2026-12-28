/* Verschlüsselt gespeicherte Stunden mit AES-256-GCM aus WebCrypto.
   In der App liegt der Schlüssel geschützt durch Android Keystore oder iOS-Schlüsselbund, nicht neben den Daten.
   Im Browser gibt es das nicht. Dort liegt er nicht auslesbar in derselben Datenbank, das schützt deutlich schwächer.
   Fehler: „lost“ heißt, der Schlüssel ist endgültig weg. Alles andere gilt als vorübergehend und erzeugt nie einen neuen. */
(function () {
  'use strict';
  const NAME = 'schluessel', AES = 'AES-GCM', USE = ['encrypt', 'decrypt'];
  let cached = null;
  const ready = new Promise(ok => { if (window.cordova) document.addEventListener('deviceready', ok); else ok(); });

  async function native(reset) {
    await ready;
    const answer = await new Promise((ok, no) => {
      const plugin = window.TafelRegieDisplay;
      if (!plugin || !plugin.key) return no(new Error('unavailable'));
      plugin.key(reset, ok, e => no(new Error(e === 'lost' ? 'lost' : 'unavailable')));
    });
    const raw = Uint8Array.from(atob(String(answer).split(':')[1] || ''), c => c.charCodeAt(0));
    if (raw.length !== 32) throw new Error('unavailable');
    try { return await crypto.subtle.importKey('raw', raw, AES, false, USE); } finally { raw.fill(0); }
  }
  // Der Vorschlag gilt nur, wenn noch keiner da ist. So bekommen zwei offene Fenster denselben Schlüssel.
  async function browser(reset, run) {
    const fresh = await crypto.subtle.generateKey({ name: AES, length: 256 }, false, USE);
    let key = fresh;
    await run('readwrite', s => {
      if (reset) return s.put(fresh, NAME);
      const r = s.get(NAME); r.onsuccess = () => { if (r.result) key = r.result; else s.put(fresh, NAME); }; return r;
    }, NAME);
    return key;
  }
  // run: Zugriff auf die Datenbank aus speicher.js
  function key(run, reset) {
    if (!cached || reset) {
      const job = window.cordova ? native(!!reset) : browser(!!reset, run);
      cached = job; job.catch(() => { if (cached === job) cached = null; });
    }
    return cached;
  }
  // label bindet die Daten an ihre Stunde. Vertauschte Teile lassen sich nicht öffnen.
  const params = (iv, label) => ({ name: AES, iv, additionalData: new TextEncoder().encode(label) });
  async function seal(k, value, label) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv, data: await crypto.subtle.encrypt(params(iv, label), k, new TextEncoder().encode(JSON.stringify(value))) };
  }
  const unseal = async (k, box, label) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(params(box.iv, label), k, box.data)));
  window.TR.vault = { NAME, key, seal, unseal };
})();
