/* Kostenlos oder Vollversion. Verkauft wird nur in der iOS-App über den App Store.
   Im Browser und in der Android-Testversion gibt es keinen Kauf, dort ist alles frei. */
(function () {
  'use strict';
  /* Was zur Vollversion gehört. Zum Ändern hier eintragen oder streichen. Möglich sind:
     compare, cloze, pdf, sheet, ocr, save (Stunden speichern), template (Schablonen), shuffle, timer, aids, pages (weitere Fotos) */
  const PRO = ['compare', 'cloze', 'pdf', 'sheet', 'ocr', 'save', 'template'], TRIALS = 3;
  const KEY = 'vollversion', USED = 'probestunden';
  const read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* gilt dann bis zum Schließen */ } };
  const active = !!window.cordova && window.cordova.platformId === 'ios';
  // Der letzte bekannte Stand gilt sofort. So ist ohne Internet und vor der Antwort des Systems niemand ausgesperrt.
  let known = read(KEY) || '', used = Math.min(TRIALS, Math.max(0, parseInt(read(USED), 10) || 0)), price = '', change = () => {};
  /* Ein echter Kauf erlischt nur durch eine Erstattung oder einen Widerruf von Apple, nicht durch eine leere Antwort.
     Testkäufe (Sandbox, Xcode) folgen immer der Antwort. */
  function apply({ state, env }) {
    const was = known;
    if (state === 'owned') known = env || 'Production'; else if (state === 'revoked' || known !== 'Production') known = '';
    if (known !== was) { write(KEY, known || null); change(); }
  }
  const ready = new Promise(ok => { if (active) document.addEventListener('deviceready', ok); });
  // limit nur für Abfragen ohne Fenster des Systems: Antwortet der App Store nicht, soll niemand ewig warten. Käufe laufen ohne Frist.
  const call = async (name, limit) => {
    await ready;
    return new Promise((ok, no) => { if (limit) setTimeout(() => no(new Error('offline')), limit); const p = window.ZeigewerkKauf; if (!p) return no(new Error('unavailable')); p[name](ok, e => no(new Error(['offline', 'unavailable', 'notallowed'].includes(e) ? e : 'failed'))); });
  };
  const job = async name => { const r = await call(name); apply(r); return r.result; };
  // Beim Zurückkehren in die App erneut nachsehen, etwa nach einer Genehmigung auf einem anderen Gerät
  const look = () => { if (window.ZeigewerkKauf) window.ZeigewerkKauf.watch(apply); };
  if (active) { ready.then(look); document.addEventListener('resume', look); }
  window.TR.shop = {
    PRO, TRIALS, active,
    get owned() { return !!known; }, get left() { return TRIALS - used; }, get price() { return price; },
    onChange(f) { change = f; },
    async load() { price = String(await call('price', 20000)); return price; },
    buy: () => job('buy'), restore: () => job('restore'),
    useTrial() { if (used < TRIALS) write(USED, String(++used)); }
  };
})();
