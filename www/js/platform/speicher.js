/* Gespeicherte Stunden in der lokalen Datenbank dieses Geräts (IndexedDB). Nur auf ausdrücklichen Wunsch.
   Name, Zeitpunkt und Inhalt sind verschlüsselt (tresor.js): head für die Liste, body für die Stunde.
   Abgelegt wird ausschließlich die bereinigte Arbeitskopie: keine Originale, Dateinamen, Stiftstriche oder Aufdeckzustände. */
(function () {
  'use strict';
  const DB = 'tafelregie', STORE = 'stunden', VERSION = 1, SEALED = 2, vault = window.TR.vault, L = window.TR.lesson;
  const open = () => new Promise((ok, no) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = e => { if (e.oldVersion < 1) r.result.createObjectStore(STORE, { keyPath: 'id' }); r.result.createObjectStore(vault.NAME); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  });
  // Erst wenn die Transaktion abgeschlossen ist, gilt etwas als gespeichert. Bei Fehlern bleibt der alte Stand erhalten.
  async function run(mode, job, store = STORE) {
    const db = await open();
    try {
      return await new Promise((ok, no) => {
        const tx = db.transaction(store, mode, { durability: 'strict' }), r = job(tx.objectStore(store));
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
  const isMasks = list => Array.isArray(list) && list.every(m => ['A', 'B', 'C'].includes(m.slot) && isRect(m.rect) && L.goodShape(m) && Number.isInteger(m.step) && m.step > 0);
  const plain = list => list.map(m => ({ slot: m.slot, rect: [...m.rect], ...L.shapeOnly(m), step: m.step }));
  // Nur Markierungen aus der Vorschau. Was im Unterricht dazukam, bleibt flüchtig.
  const kept = list => list.filter(k => k.keep).map(({ slot, kind, color, pts, w }) => ({ slot, kind, color, w, pts: pts.map(p => [...p]) }));
  const marks = list => (Array.isArray(list) ? list.filter(L.goodMark) : []).map(k => ({ ...k, keep: true }));
  const valid = l => l && l.version === VERSION && ['compare', 'cover', 'cloze'].includes(l.kind) && Array.isArray(l.masks) && (l.masks.length > 0 || l.kind === 'cover')
    && isMasks(l.masks) && (l.more === undefined || (Array.isArray(l.more) && l.more.every(k => typeof k.image === 'string' && isMasks(k.masks))));
  const sealed = l => l && l.version === SEALED && l.head && l.body;
  async function seal(k, l) {
    const { id, name, time } = l;
    return { id, version: SEALED, head: await vault.seal(k, { name, time }, id + '/head'), body: await vault.seal(k, l, id + '/body') };
  }
  // Stunden aus Versionen vor 0.3.0 umstellen. Erst wenn sich die neue Fassung öffnen lässt, ersetzt sie die alte.
  async function upgrade(k, l) {
    const box = await seal(k, l);
    if (JSON.stringify(await vault.unseal(k, box.body, l.id + '/body')) !== JSON.stringify(l)) throw new Error('check');
    await run('readwrite', s => { const r = s.get(l.id); r.onsuccess = () => { const now = r.result; if (now && now.version === VERSION && now.time === l.time) s.put(box); }; return r; });
  }
  // state: '' lesbar, 'locked' Schlüssel gerade nicht erreichbar, 'lost' nicht mehr zu öffnen
  async function list() {
    let all; try { all = await run('readonly', s => s.getAll()); } catch (e) { return []; }
    if (!all.length) return [];
    let k = null, state = 'lost'; try { k = await vault.key(run); } catch (e) { if (e.message !== 'lost') state = 'locked'; }
    const out = [];
    for (const l of all) {
      if (valid(l)) { out.push({ id: l.id, name: l.name, time: l.time, state: '' }); if (k) try { await upgrade(k, l); } catch (e) { /* bleibt lesbar, nächster Versuch beim nächsten Start */ } continue; }
      let head = null; if (k && sealed(l)) try { head = await vault.unseal(k, l.head, l.id + '/head'); } catch (e) { /* passt nicht zum Schlüssel */ }
      out.push(head ? { id: l.id, ...head, state: '' } : { id: l.id, name: '', time: 0, state: sealed(l) ? state : 'lost' });
    }
    return out.sort((a, b) => b.time - a.time);
  }
  // S: Stunde aus app.js. Gibt die Kennung zurück oder wirft.
  async function save(S, name) {
    // Mehrere Fotos: das erste wie bisher, die übrigen in „more“
    const [one, ...rest] = S.pages.length ? S.pages : [{ masks: S.masks, question: S.question, strokes: S.strokes }], slots = {};
    const from = one.slot ? { ...S.slots, A: one.slot } : S.slots;
    for (const k of ['A', 'B', 'C']) if (from[k].image && S.kind !== 'cloze') slots[k] = { image: bytes(from[k].image), titleKey: from[k].titleKey || '' };
    const more = rest.map(k => ({ image: bytes(k.slot.image), masks: plain(k.masks), marks: kept(k.strokes), question: k.question }));
    const id = S.savedId || String(Date.now()) + Math.random().toString(36).slice(2, 6);
    // Ist der alte Schlüssel endgültig weg, sind es auch die alten Stunden. Nur dann entsteht hier ein neuer.
    let k; try { k = await vault.key(run); } catch (e) { if (e.message !== 'lost') throw e; k = await vault.key(run, true); }
    const box = await seal(k, { id, version: VERSION, time: Date.now(), name: name.slice(0, 60), kind: S.kind, slots,
      masks: plain(one.masks), marks: kept(one.strokes), text: S.kind === 'cloze' ? S.text : '', gaps: S.kind === 'cloze' ? S.gaps.map(({ from, to }) => ({ from, to })) : [],
      question: one.question, ...(more.length ? { more } : {}), promptKeys: S.promptKeys, staggered: S.staggered, bank: S.bank });
    await run('readwrite', s => s.put(box));
    return id;
  }
  async function load(id) {
    let l = await run('readonly', s => s.get(id));
    if (sealed(l)) l = await vault.unseal(await vault.key(run), l.body, id + '/body');
    if (!valid(l)) throw new Error('invalid');
    const images = {};
    for (const k of Object.keys(l.slots)) images[k] = await window.TR.image.fromSource(l.slots[k].image);
    const more = []; for (const k of l.more || []) more.push({ ...k, marks: marks(k.marks), image: await window.TR.image.fromSource(k.image) });
    return { ...l, marks: marks(l.marks), images, more };
  }
  // Alles löschen. Mit dem neuen Schlüssel sind auch Reste der alten Datenbankdateien nicht mehr lesbar.
  async function wipe() {
    await run('readwrite', s => s.clear());
    try { await vault.key(run, true); } catch (e) { /* die Stunden selbst sind gelöscht */ }
  }
  window.TR.store = { list, save, load, wipe, remove: id => run('readwrite', s => s.delete(id)) };
})();
