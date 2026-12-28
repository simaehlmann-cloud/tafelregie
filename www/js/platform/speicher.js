/* Gespeicherte Stunden in der lokalen Datenbank dieses Geräts (IndexedDB). Nur auf ausdrücklichen Wunsch.
   Abgelegt wird ausschließlich die bereinigte Arbeitskopie: keine Originale, Dateinamen, Stiftstriche oder Aufdeckzustände. */
(function () {
  'use strict';
  const DB = 'tafelregie', STORE = 'stunden', VERSION = 1;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  // Erst wenn die Transaktion abgeschlossen ist, gilt etwas als gespeichert. Bei Fehlern bleibt der alte Stand erhalten.
  async function run(mode, job) {
    const db = await open();
    try {
      return await new Promise((ok, no) => {
        const tx = db.transaction(STORE, mode), r = job(tx.objectStore(STORE));
        tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error || new Error('abort'));
      });
    } finally { db.close(); }
  }
  function bytes(canvas) {
    // Zeichnungen und Text verlustfrei, Fotos als JPEG, je nachdem was kleiner ist
    const png = canvas.toDataURL('image/png'), jpg = canvas.toDataURL('image/jpeg', 0.92);
    return png.length < jpg.length * 1.3 ? png : jpg;
  }
  const isRect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001;
  const isMasks = list => Array.isArray(list) && list.every(m => ['A', 'B', 'C'].includes(m.slot) && isRect(m.rect) && Number.isInteger(m.step) && m.step > 0);
  const plain = list => list.map(({ slot, rect, step }) => ({ slot, rect: [...rect], step }));
  const valid = l => l && l.version === VERSION && ['compare', 'cover', 'cloze'].includes(l.kind) && Array.isArray(l.masks) && (l.masks.length > 0 || l.kind === 'cover')
    && isMasks(l.masks) && (l.more === undefined || (Array.isArray(l.more) && l.more.every(k => typeof k.image === 'string' && isMasks(k.masks))));
  async function list() {
    try { return (await run('readonly', s => s.getAll())).filter(valid).sort((a, b) => b.time - a.time).map(({ id, name, time }) => ({ id, name, time })); } catch (e) { return []; }
  }
  // S: Stunde aus app.js. Gibt die Kennung zurück oder wirft.
  async function save(S, name) {
    // Mehrere Fotos: das erste wie bisher, die übrigen in „more“
    const [one, ...rest] = S.pages.length ? S.pages : [{ masks: S.masks, question: S.question }], slots = {};
    const from = one.slot ? { ...S.slots, A: one.slot } : S.slots;
    for (const k of ['A', 'B', 'C']) if (from[k].image && S.kind !== 'cloze') slots[k] = { image: bytes(from[k].image), titleKey: from[k].titleKey || '' };
    const more = rest.map(k => ({ image: bytes(k.slot.image), masks: plain(k.masks), question: k.question }));
    const id = S.savedId || String(Date.now()) + Math.random().toString(36).slice(2, 6);
    await run('readwrite', s => s.put({ id, version: VERSION, time: Date.now(), name: name.slice(0, 60), kind: S.kind, slots,
      masks: plain(one.masks), text: S.kind === 'cloze' ? S.text : '', gaps: S.kind === 'cloze' ? S.gaps.map(({ from, to }) => ({ from, to })) : [],
      question: one.question, ...(more.length ? { more } : {}), promptKeys: S.promptKeys, staggered: S.staggered, bank: S.bank }));
    return id;
  }
  async function load(id) {
    const l = await run('readonly', s => s.get(id));
    if (!valid(l)) throw new Error('invalid');
    const images = {};
    for (const k of Object.keys(l.slots)) images[k] = await window.TR.image.fromSource(l.slots[k].image);
    const more = []; for (const k of l.more || []) more.push({ ...k, image: await window.TR.image.fromSource(k.image) });
    return { ...l, images, more };
  }
  window.TR.store = { list, save, load, remove: id => run('readwrite', s => s.delete(id)) };
})();
