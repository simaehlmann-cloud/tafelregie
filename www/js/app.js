/* Ablauf: Start → Fotos vorbereiten → Stellen abdecken → Unterricht. Lückentext: Start → Text → Lücken → Unterricht.
   Gespeichert werden Schablonen und Stunden nur auf ausdrücklichen Wunsch. */
(function () {
  'use strict';
  const { lesson: L, i18n, image: I, render: R, output: O, editor, examples, theme, cloze: Z, textImage, template: V, pdf: P, blatt: B, ocr: T, saveFile, store: D, shop, legal, licenses, icon } = window.TR, t = i18n.t;
  const $ = id => document.getElementById(id), SLOTS = ['A', 'B', 'C'], PAIR = ['A', 'B'], FULL = [0, 0, 1, 1], HOME = { scale: 1, cx: 0.5, cy: 0.5 };
  const emptySlot = () => ({ image: null, raw: null, quad: null, crop: FULL, redact: [], titleKey: '' });
  // kind: compare (A und B), cover (ein Bild), cloze (Lückentext)
  // demo: mitgeliefertes Beispiel, loaded: gespeicherte Stunde, trial: Probestunde, counted: sie ist gezählt, began: war schon freigegeben
  const fresh = () => ({ demo: false, loaded: false, trial: false, counted: false, began: false, screen: 'start', kind: 'compare', side: 'A', full: false, hand: false, text: '', gaps: [], rounds: null, round: 0, strokes: [], pen: false, pointer: false, covering: false, more: false, quick: false, pages: [], page: 0, bank: false, template: null, check: false, savedId: '', savedName: '', tour: -1, lasered: false, scene: '', slots: { A: emptySlot(), B: emptySlot(), C: emptySlot() }, third: false, showC: false, aid: null, tools: false, words: {}, reading: false, removed: null, timer: null, masks: [], promptKeys: null, question: null,
    tool: 'crop', sel: null, undo: [], reveal: L.closed(), view: HOME, phase: 'preview', staggered: false, t0: 0, prep: 0 });
  let lessons = [], hinted = false, inkHinted = false, coverHinted = false, ways = false, ideas = false, shape = 'rect', ticker = 0;
  // Zuletzt gewähltes Werkzeug zum Markieren. Linien und durchscheinende Farben merken sich ihre Farbe getrennt.
  const ink = { kind: 'marker', line: 'red', fill: 'yellow' }, tint = () => ['marker', 'area'].includes(ink.kind) ? 'fill' : 'line';
  let S = fresh(), target = 'A', panels = {}, sureTimer = 0, toastTimer = 0, sendTimer = 0;
  const outCanvas = I.canvas(O.W, O.H);
  outCanvas.getContext('2d', { willReadFrequently: true });

  const narrow = matchMedia('(max-width:600px),(max-height:480px)');
  const used = () => S.kind === 'compare' ? (S.third ? SLOTS : PAIR) : ['A'];
  // Der dritte Weg zählt im Unterricht erst mit, wenn er eingeblendet ist
  const shown = () => S.showC ? S.masks : S.masks.filter(m => m.slot !== 'C');

  // Knopf beschriften. Das Symbol steht in data-i.
  function label(e, text, i) {
    if (!e.dataset.i) { e.textContent = text; return; }
    const n = i || e.dataset.i, now = e.dataset.now; if (now === n + text) return;
    e.dataset.now = n + text; e.innerHTML = icon(n) + '<span></span>'; e.lastChild.textContent = text;
  }
  document.querySelectorAll('[data-i]:not([data-t])').forEach(e => label(e, ''));

  // ---------- Einstellungen ----------
  // Nur unkritische Werte: Sprache, Darstellung, Kontrast der Abdeckungen
  const PREFS = 'einstellungen', host = document.documentElement.dataset.theme || '';
  let prefs = {}; try { prefs = JSON.parse(localStorage.getItem(PREFS)) || {}; } catch (e) { /* ohne Speicher gelten die Vorgaben */ }
  function applyPrefs() {
    if (i18n.table[prefs.lang]) i18n.lang = prefs.lang;
    const d = ['light', 'dark'].includes(prefs.theme) ? prefs.theme : host;
    if (d) document.documentElement.dataset.theme = d; else delete document.documentElement.dataset.theme;
    theme.strong = !!prefs.strong;
    document.body.classList.toggle('simple', simple());
  }
  const tapeColor = () => L.TAPES.includes(prefs.tape) ? prefs.tape : 'orange'; // für neue Abdeckungen
  // Einfache Ansicht: Vorgabe für alle, blendet nur Knöpfe mit der Klasse „extra“ aus
  function simple() { return prefs.tools !== 'all'; }
  function setPref(k, v) { prefs = { ...prefs, [k]: v }; try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* gilt dann bis zum Schließen */ } applyPrefs(); }
  applyPrefs();
  function paintSettings() {
    const seg = (k, now, list) => `<div class="setting"><span>${t('set_' + k)}</span><div class="seg" role="group">${list.map(([v, l]) => `<button data-a="${k}" data-v="${v}" aria-pressed="${v === now}">${l}</button>`).join('')}</div></div>`;
    $('setbody').innerHTML = seg('tools', simple() ? '1' : '0', [['1', t('toolsFew')], ['0', t('toolsAll')]]) + seg('lang', i18n.lang, [['de', 'Deutsch'], ['en', 'English']])
      + seg('theme', prefs.theme || 'auto', [['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')]])
      + seg('strong', prefs.strong ? '1' : '0', [['0', t('strongOff')], ['1', t('strongOn')]])
      + `<p>${t('strongHint')}</p>${shop.active && S.phase !== 'live' ? `<div class="setting"><span>${t('pro')}</span><button data-a="shop">${t(shop.owned ? 'proOwnedShort' : 'proFree')}</button></div>` : ''}<div class="stack">${S.screen === 'start' ? `<button data-a="tour">${t('tourStart')}</button>` : ''}${['help', 'privacy', 'imprint', 'licenses'].map(k => `<button data-a="read" data-v="${k}">${t('set_' + k)}</button>`).join('')}<button id="wipesaved" data-a="wipesaved">${t('wipeSaved')}</button></div><p class="ver">${t('version', { v: legal.VERSION })}</p>`;
    $('wipesaved').disabled = !lessons.length && !V.load().length;
  }
  function readText(kind) {
    const box = $('textbody'), add = (tag, text, to) => { const e = document.createElement(tag); e.textContent = text; (to || box).append(e); return e; };
    $('texth').textContent = t('set_' + kind); box.replaceChildren(); box.lang = i18n.lang; box.dataset.kind = kind;
    if (kind === 'privacy' || kind === 'imprint') add('p', t('legalDate')).className = 'draft';
    if (kind === 'licenses') for (const [name, text] of licenses) { const d = add('details', ''); add('summary', name, d); add('pre', text, d); }
    else for (const [head, parts] of legal[kind][i18n.lang]) {
      const to = kind === 'help' ? add('details', '') : box; if (head) add(kind === 'help' ? 'summary' : 'h3', head, to);
      for (const p of parts) if (Array.isArray(p)) { const ul = add('ul', '', to); p.forEach(k => add('li', k, ul)); } else { const e = add('p', p, to), m = kind === 'help' && /^(Im Unterricht|In class): /.exec(p); if (m) { e.className = 'idea'; e.replaceChildren(); add('b', m[0], e); e.append(p.slice(m[0].length)); } }
    }
    $('helpex').hidden = kind !== 'help' || S.screen !== 'start';
    if (!$('textdlg').open) $('textdlg').showModal(); box.scrollTop = 0;
  }

  // ---------- Vollbild ----------
  // In der App reicht das Ausblenden der Leisten. Wo der Browser es erlaubt, verschwindet auch dessen Rahmen.
  function setFull(on) {
    S.full = on;
    const el = document.documentElement;
    try {
      if (window.cordova) { if (window.cordova.platformId === 'android' && window.TafelRegieDisplay) window.TafelRegieDisplay.fullscreen(on); return paint(); } // Android: Status- und Navigationsleiste
      if (on && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } catch (e) { /* nicht erlaubt: Leisten sind trotzdem ausgeblendet */ }
    paint();
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.full) { S.full = false; paint(); } });

  // ---------- Vorbereitung ----------
  const remember = () => { S.undo.push({ slots: Object.fromEntries(SLOTS.map(s => [s, { ...S.slots[s] }])), masks: S.masks, third: S.third, strokes: S.strokes }); };
  const patch = (slot, p) => { S.slots = { ...S.slots, [slot]: { ...S.slots[slot], ...p } }; };
  const editors = {};
  $('panels').innerHTML = SLOTS.map(s => `<section class="panel" aria-label="${s}"><div><b>${s}</b><span class="seg tabs">${SLOTS.map(k => `<button data-a="side" data-v="${k}">${k}</button>`).join('')}</span><span class="gap"></span>
    <button class="zoom" data-a="zoomed" data-s="${s}" data-f="0.67" data-l="zoomMinus">−</button><button class="zoom" data-a="zoomed" data-s="${s}" data-f="1.5" data-l="zoomPlus">+</button><button class="hand" data-a="hand" data-t="hand"></button>
    <button class="clean" data-a="rotate" data-s="${s}" data-i="rotate" data-t="rotate"></button><button class="clean tone extra" data-a="tone" data-s="${s}" data-i="tone" data-t="tone"></button><button class="clean" data-a="replace" data-s="${s}" data-i="photo" data-t="replace"></button><button class="fullbtn" data-a="full" data-s="${s}" data-i="full"></button></div>
    <div class="add"><button class="primary" data-a="shoot" data-s="${s}" data-i="photo" data-t="shoot"></button><button data-a="pick" data-s="${s}" data-i="gallery" data-t="pick"></button><small data-t="addHint"></small><button data-a="pickpdf" data-s="${s}" data-t="addPdf"></button></div><canvas id="ed${s}"></canvas></section>`).join('');
  for (const s of SLOTS) editors[s] = editor($('ed' + s), s, {
    get: () => ({ ...S.slots[s], tool: S.screen === 'mask' ? 'mask' : S.tool, shape, color: tapeColor(), words: S.screen === 'mask' ? S.words[s] : null, masks: S.masks.filter(m => m.slot === s), sel: S.sel, hand: S.hand && editors[s].scale > 1 }),
    zoomed: () => paint(),
    select: id => { S.sel = id; paint(); },
    tooSmall: () => toast(t('tooSmall')), badQuad: () => toast(t('badQuad')),
    commit(slot, kind, rect, id, form) {
      remember();
      if (kind === 'crop') patch(slot, { crop: rect });
      if (kind === 'warp') patch(slot, { quad: rect });
      if (kind === 'redact') patch(slot, { redact: [...S.slots[slot].redact, rect] });
      if (kind === 'mask' && form && shape === 'lines') { addColumn(slot, rect); S.sel = null; }
      else if (kind === 'mask') { const r = L.addMask(S.masks, slot, rect, { ...form, color: tapeColor() }); S.masks = r.masks; S.sel = null; } // nicht auswählen, sonst greift der nächste Strich dessen Ecken
      if (kind === 'move') { S.masks = L.setRect(S.masks, id, rect); S.sel = id; }
      paint();
    }
  });
  // Eine aufgezogene Spalte wird zu einer Abdeckung je Zeile. Findet sich nichts zum Teilen, bleibt sie ganz verdeckt.
  function addColumn(slot, rect) {
    const list = I.lines(S.slots[slot].image, rect) || [rect]; for (const r of list) S.masks = L.addMask(S.masks, slot, r, { color: tapeColor() }).masks;
    toast(list.length > 1 ? t('columnOk', { n: list.length }) : t('columnNone'));
  }
  function setImage(slot, image) {
    own();
    if (!S.t0) S.t0 = Date.now();
    remember();
    S.masks = L.compact(S.masks.filter(m => m.slot !== slot)); S.words = {}; S.strokes = S.strokes.filter(k => k.slot !== slot);
    patch(slot, { ...emptySlot(), image });
  }
  async function addFiles(files) {
    const all = [...files], max = room(); if (all.length > max && S.kind === 'cover') toast(t('tooMany', { n: MAX }));
    try { await takeAll(all.slice(0, max), f => I.fromFile(f), 'badImage'); }
    finally { if (window.TafelRegieDisplay && window.TafelRegieDisplay.forgetPhotos) window.TafelRegieDisplay.forgetPhotos(); }
  }
  /* Fotos oder PDF-Seiten übernehmen. In der Vorbereitung füllen sie A und B, sonst kommen sie als Fotos in die Stunde.
     Wer inzwischen beendet oder weitergeht, bekommt nichts nachgeliefert. */
  async function takeAll(list, load, bad) {
    let lesson = S, slot = target, first = true; const quick = S.quick, open = () => S === lesson && (quick ? !first || swap() || S.screen === 'clean' : S.screen === 'clean');
    for (const f of list) {
      let img; try { img = await load(f); } catch (e) { if (open()) toast(t(bad)); continue; }
      if (!img) return; // abgebrochen
      if (!open()) return I.wipe(img);
      if (!quick) { setImage(slot, img); slot = slot === 'A' ? 'B' : 'A'; continue; }
      if (first) { showFirst(img); lesson = S; first = false; } else { addPage(img); paint(); }
    }
    paint();
  }
  const swap = () => S.quick && S.screen === 'teach' && S.phase !== 'live';

  // ---------- Mehrere Fotos in einer Stunde ----------
  /* S.pages hält alle Fotos, sobald es mehr als eines ist. Das sichtbare liegt wie sonst in S, abgelegt wird es beim Blättern.
     seen: Die Lehrkraft hatte dieses Foto schon vor sich. Ungesehene Fotos erscheinen nie sofort bei der Klasse. */
  const MAX = 12, count = () => S.pages.length || (S.slots.A.image ? 1 : 0);
  const blank = image => ({ slot: { ...emptySlot(), image }, masks: [], reveal: L.closed(), strokes: [], question: null, seen: false });
  function stash() { if (S.pages.length) Object.assign(S.pages[S.page], { slot: S.slots.A, masks: S.masks, reveal: S.reveal, strokes: S.strokes, question: S.question }); }
  function addPage(image) {
    own();
    if (!S.pages.length) { S.pages = [{ ...blank(null), seen: true }]; S.page = 0; }
    stash(); S.pages.push(blank(image));
  }
  function openPage(i) {
    const k = S.pages[i]; S.page = i; S.slots = { ...S.slots, A: k.slot }; Object.assign(S, { masks: k.masks, reveal: k.reveal, strokes: k.strokes, question: k.question, view: HOME, aid: null, words: {}, sel: null, undo: [] });
    laserOff(); grab = line = coverDraft = null; tapOk = false; calm();
    if (S.phase === 'paused') S.phase = 'preview';
    if (S.phase === 'live' && !k.seen) { S.phase = 'preview'; toast(t('unseen')); }
    paint();
  }
  function flip(by) {
    const i = S.page + by; if (S.screen !== 'teach' || !S.pages[i]) return;
    if (coverDraft) S.masks = coverDraft.base;
    stash(); openPage(i);
  }
  // Sofort in die Vorschau. Freigegeben ist das Foto erst nach „Zeigen“.
  function showFirst(image) {
    if (S.screen === 'teach') { addPage(image); S.phase = 'preview'; S.quick = false; S.covering = S.pen = S.pointer = false; return openPage(S.pages.length - 1); }
    const { trial, counted } = S; startLesson({ screen: 'clean', kind: 'cover', trial, counted }); setImage('A', image); bakeAll(); openTeach(); toast(t('quickHint'));
  }
  // ---------- PDF ----------
  let book = null, chosen = [], seen = null;
  const room = () => S.kind === 'cover' && S.quick ? MAX - count() : S.kind === 'compare' && target !== 'C' && !S.slots[target === 'A' ? 'B' : 'A'].image ? 2 : 1;
  function closePdf() { if (seen) seen.disconnect(); seen = null; if (book) book.close(); book = null; chosen = []; $('pages').textContent = ''; if ($('pdfdlg').open) $('pdfdlg').close(); }
  async function openPdf(file) {
    const lesson = S; closePdf();
    $('pdfhint').textContent = t('pdfLoading'); $('pdfuse').hidden = true; $('pdfdlg').showModal();
    let b;
    try { b = await P.open(file); } catch (e) { closePdf(); return toast(t({ locked: 'pdfLocked', big: 'pdfBig' }[e.message] || 'pdfBad')); }
    if (S !== lesson || !$('pdfdlg').open) return b.close();
    book = b;
    if (b.pages === 1) return takePages([1]);
    $('pdfhint').textContent = t(room() < 2 ? 'pdfHint1' : S.kind === 'cover' ? 'pdfHintN' : 'pdfHint2'); $('pdfuse').hidden = room() < 2;
    $('pages').innerHTML = Array.from({ length: b.pages }, (_, i) => `<button data-a="page" data-v="${i + 1}" aria-pressed="false"><span></span>${t('pageN', { n: i + 1 })}</button>`).join('');
    // Vorschaubilder erst zeichnen, wenn sie ins Bild kommen
    seen = new IntersectionObserver(list => list.forEach(async e => {
      if (!e.isIntersecting || !seen) return;
      seen.unobserve(e.target);
      try { const c = await b.render(+e.target.dataset.v, 360); if (book === b) e.target.firstElementChild.replaceChildren(c); } catch (err) { /* Seite bleibt ohne Vorschau wählbar */ }
    }), { root: $('pages'), rootMargin: '300px' });
    $('pages').querySelectorAll('button').forEach(k => seen.observe(k)); markPages();
  }
  function markPages() {
    $('pages').querySelectorAll('button').forEach(k => { const i = chosen.indexOf(+k.dataset.v); k.setAttribute('aria-pressed', i >= 0); k.dataset.mark = i < 0 ? '' : S.kind === 'cover' ? i + 1 : i ? 'B' : 'A'; });
    $('pdfuse').disabled = !chosen.length;
  }
  async function takePages(list) {
    const b = book, keep = S.quick; let going = false; if (room() === 2 && S.kind === 'compare') target = 'A';
    $('pdfhint').textContent = t('pdfLoading'); $('pdfuse').disabled = true;
    // Bei mehreren Seiten schließt das Fenster mit der ersten, die übrigen kommen nach
    book = null; try { await takeAll(list, async n => { const c = await b.render(n, 2000); if (!going && !$('pdfdlg').open) { I.wipe(c); return null; } if (keep) { going = true; $('pdfdlg').close(); } return c; }, 'pdfBad'); } finally { b.close(); }
    closePdf(); paint();
  }

  // Bereinigung abschließen: neue Pixel, altes Bild löschen, kein Weg zurück
  // Gesetzte Ecken anwenden. Schwärzungen werden vorher eingebrannt, damit sie beim Verzerren genau sitzen bleiben.
  function straighten() {
    const list = SLOTS.filter(s => S.slots[s].image && S.slots[s].quad); if (!list.length) return;
    remember();
    for (const s of list) {
      const k = S.slots[s], flat = src => { if (!src) return null; const a = I.bake(src, FULL, k.redact), b = I.warp(a, k.quad); I.wipe(a); return b; };
      S.masks = L.warpMasks(S.masks, s, k.quad); S.strokes = L.mapMarks(S.strokes, s, L.quadMap(k.quad).from, 1);
      patch(s, { image: flat(k.image), raw: flat(k.raw), crop: FULL, redact: [], quad: null, example: false });
    }
  }
  function bakeAll() {
    straighten();
    const old = new Set([...S.undo.map(u => u.slots), S.slots].flatMap(u => SLOTS.flatMap(s => [u[s].image, u[s].raw])));
    for (const s of SLOTS) {
      const k = S.slots[s]; if (!k.image) continue;
      const image = I.bake(k.image, k.crop, k.redact);
      S.masks = L.cropMasks(S.masks, s, k.crop); { const [a, b, w, h] = k.crop; S.strokes = L.mapMarks(S.strokes, s, (u, v) => [(u - a) / w, (v - b) / h], 1 / h); }
      patch(s, { image, raw: null, crop: FULL, redact: [] });
    }
    S.undo = []; S.words = {};
    old.forEach(I.wipe);
  }
  const wipeAll = () => { S.undo.forEach(u => SLOTS.forEach(s => { I.wipe(u.slots[s].image); I.wipe(u.slots[s].raw); })); SLOTS.forEach(s => { I.wipe(S.slots[s].image); I.wipe(S.slots[s].raw); }); S.pages.forEach(k => { I.wipe(k.slot.image); I.wipe(k.slot.raw); }); T.stop(); };

  // Schablone nach dem Bereinigen einpassen, danach muss die Lehrkraft jede Fläche prüfen
  function fitTemplate() {
    if (!S.template || S.masks.length) return;
    for (const m of [...S.template.masks].sort((a, b) => a.step - b.step)) if (used().includes(m.slot) && S.slots[m.slot].image) {
      const k = L.addMask(S.masks, m.slot, m.rect, m); S.masks = k.masks.map(q => q.id === k.id ? { ...q, step: m.step } : q);
    }
    S.masks = L.compact(S.masks); S.staggered = S.template.staggered; S.template = null; S.check = S.masks.length > 0;
  }

  // ---------- Lückentext ----------
  function buildCloze() {
    // Nach einer Textänderung säßen Markierungen an der falschen Stelle
    const key = S.text + JSON.stringify(S.gaps); if (S.clozeKey !== key) S.strokes = []; S.clozeKey = key;
    I.wipe(S.slots.A.image);
    const r = textImage(S.text, S.gaps);
    patch('A', { ...emptySlot(), image: r.image }); S.masks = r.masks;
  }
  function paintWords() {
    const box = $('words'), marks = []; let pos = 0, html = '';
    const esc = v => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const words = Z.words(S.text);
    const wordHtml = (w, i) => `<span data-w="${i}">${esc(S.text.slice(w.from, w.to))}</span>`;
    const run = (from, to) => { let out = '', q = from; words.forEach((w, i) => { if (w.from >= from && w.to <= to) { out += esc(S.text.slice(q, w.from)) + wordHtml(w, i); q = w.to; } }); return out + esc(S.text.slice(q, to)); };
    S.gaps.forEach((g, i) => { html += run(pos, g.from) + `<mark><sup>${i + 1}</sup>${run(g.from, g.to)}</mark>`; pos = g.to; });
    box.innerHTML = html + run(pos, S.text.length);
  }
  let pick = null;
  const wordAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY), w = el && el.closest('[data-w]'); return w ? +w.dataset.w : -1; };
  $('words').addEventListener('pointerdown', e => { const w = wordAt(e); pick = w < 0 || !e.isPrimary ? null : { from: w, to: w }; });
  $('words').addEventListener('pointermove', e => {
    if (!pick) return; const w = wordAt(e); if (w >= 0) pick.to = w;
    const [a, b] = [Math.min(pick.from, pick.to), Math.max(pick.from, pick.to)];
    document.querySelectorAll('#words [data-w]').forEach(el => el.classList.toggle('on', a !== b && +el.dataset.w >= a && +el.dataset.w <= b));
  });
  $('words').addEventListener('pointercancel', () => { pick = null; paintWords(); });
  $('words').addEventListener('pointerup', () => {
    if (!pick) return;
    const w = Z.words(S.text), a = w[Math.min(pick.from, pick.to)], b = w[Math.max(pick.from, pick.to)];
    S.gaps = a === b ? Z.toggle(S.gaps, a) : Z.add(S.gaps, a.from, b.to); S.rounds = null; pick = null; paint();
  });

  // ---------- Arbeitsblatt ----------
  let sheetPages = [], sheetSolution = false;
  function paintSheet() {
    const cloze = S.kind === 'cloze', slots = {}; sheetPages.forEach(p => I.wipe(p.canvas));
    for (const s of SLOTS) slots[s] = { image: S.slots[s].image, title: S.slots[s].titleKey && t(S.slots[s].titleKey) };
    const prompt = S.question !== null ? S.question : S.promptKeys ? t(S.promptKeys[0]) : standard();
    sheetPages = B.sheet({ kind: S.kind, slots, masks: S.masks, marks: S.strokes.filter(k => k.keep), text: S.text, gaps: S.gaps, prompt, solution: sheetSolution, bank: cloze && S.bank && !sheetSolution ? Z.bank(S.text, S.gaps) : null,
      labels: { name: t('name'), date: t('date'), solution: t('solution'), bank: t('bank') } });
    $('sheetview').replaceChildren(...sheetPages.map(p => p.canvas));
    $('sheetnote').textContent = t(sheetSolution ? 'solutionNote' : 'sheetNote') + (sheetPages.length > 1 ? ' ' + t('sheetPages', { n: sheetPages.length }) : '');
    document.querySelectorAll('[data-a=sheetkind]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === '1') === sheetSolution));
    $('sheetbank').hidden = !cloze || sheetSolution; $('sheetbank').setAttribute('aria-pressed', S.bank);
  }

  // ---------- Unterricht ----------
  // Ein einzelnes Foto kommt ohne Überschrift aus, solange keine eingetragen ist
  const standard = () => S.kind === 'cover' ? '' : t(S.kind === 'cloze' ? 'questionCloze' : 'questionDefault');
  function scene() {
    const masks = shown(), progress = L.progress(masks, S.reveal), slots = {};
    for (const s of SLOTS) if (s !== 'C' || S.showC) slots[s] = { image: S.slots[s].image, title: S.slots[s].titleKey && t(S.slots[s].titleKey) };
    const prompt = S.question !== null ? S.question : S.promptKeys ? t(S.promptKeys[Math.min(progress.done, S.promptKeys.length - 1)]) : standard();
    return { slots, masks, aid: S.aid, state: S.reveal, view: S.view, prompt, progress, strokes: S.strokes, timer: clock(), bank: S.kind === 'cloze' && S.bank ? Z.bank(S.text, S.gaps) : null };
  }
  function sendFrame() {
    clearTimeout(sendTimer); sendTimer = 0;
    if (S.screen !== 'teach' || S.phase !== 'live' || O.status !== 'confirmed') return;
    outPanels = R.classView(outCanvas, scene()); O.send(outCanvas);
  }
  function drawStage(moving) {
    if (S.screen !== 'teach' || S.phase === 'paused') laserOff();
    if (S.screen !== 'teach') return;
    if (S.phase === 'paused') { line = null; if (coverDraft) { S.masks = coverDraft.base; coverDraft = null; } }
    $('teach').style.setProperty('--dock', $('teach').clientHeight - $('stage').offsetTop - $('stage').offsetHeight + 'px');
    const c = $('stage'), r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
    if (S.phase === 'paused') { panels = {}; R.neutral(c, t('paused') + (S.timer ? ' · ' + clock().text : '')); }
    else { panels = R.classView(c, scene()); if (S.covering) drawHandles(c, d); }
    if (S.phase !== 'live') { clearTimeout(sendTimer); sendTimer = 0; O.neutral(); }
    else if (moving) sendTimer = sendTimer || setTimeout(sendFrame, 90);
    else sendFrame();
  }
  /* Griffe der gewählten Abdeckung, dazu der Umriss offener Abdeckungen, damit sie sich antippen lassen.
     Nur auf dem eigenen Schirm. Das Bild für die Zweitanzeige entsteht getrennt davon. */
  function drawHandles(c, d) {
    const x = c.getContext('2d');
    for (const m of shown()) {
      const p = panels[m.slot], on = m.id === S.sel; if (!p || (!on && !L.isOpen(S.reveal, m.id))) continue;
      x.save(); x.beginPath(); x.rect(...p.frame); x.clip(); R.trace(x, m, p.image, 0);
      x.strokeStyle = '#fff'; x.lineWidth = (on ? 5 : 3) * d; x.stroke(); x.strokeStyle = theme.now.brand; x.lineWidth = (on ? 2.5 : 1.5) * d; if (!on) x.setLineDash([6 * d, 4 * d]); x.stroke(); x.setLineDash([]);
      if (on) for (const [a, b] of corners(m)) { x.beginPath(); x.arc(a, b, 9 * d, 0, 7); x.fillStyle = theme.now.brand; x.fill(); x.lineWidth = 3 * d; x.strokeStyle = '#fff'; x.stroke(); }
      x.restore();
    }
  }
  const corners = m => { const [ix, iy, iw, ih] = panels[m.slot].image, [a, b, w, h] = m.rect; return [[a, b], [a + w, b], [a, b + h], [a + w, b + h]].map(([u, v]) => [ix + u * iw, iy + v * ih]); };
  /* Beginn eines Zugs mit „Abdecken“. Nur die gewählte Abdeckung lässt sich verschieben oder an den Ecken ziehen.
     Sonst könnte ein Zug, der eine neue aufziehen soll, eine vorhandene wegschieben und die Lösung zeigen. */
  function startCover(slot, p) {
    const at = inkAt(slot, p), base = S.masks, m = base.find(k => k.id === S.sel && k.slot === slot), draft = { slot, pts: [at], base, from: p };
    if (!m) return draft;
    const c = corners(m), dist = c.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])), i = dist.indexOf(Math.min(...dist)), near = 26 * stage.width / stage.clientWidth, [a, b, w, h] = m.rect;
    if (dist[i] < near && (dist[i] < near / 2 || !L.contains([a + w * 0.3, b + h * 0.3, w * 0.4, h * 0.4], ...at, 0))) return { ...draft, edit: { m, fix: [i % 2 ? a : a + w, i > 1 ? b : b + h] } };
    return L.covers(m, ...at) ? { ...draft, edit: { m } } : draft;
  }
  function dragCover(p) {
    const d = coverDraft, i = panels[d.slot].image, ratio = i[2] / i[3], q = inkAt(d.slot, p), e = d.edit; d.pts.push(q);
    if (!e) { S.sel = null; const k = L.drawn(shape, d.pts, ratio); S.masks = L.addMask(d.base, d.slot, k.rect, { ...k, color: tapeColor() }).masks; return; }
    const rect = e.fix ? L.drawn(e.m.shape === 'round' ? 'round' : 'rect', [e.fix, q], ratio).rect : L.moveRect(e.m.rect, q[0] - d.pts[0][0], q[1] - d.pts[0][1]);
    if (L.bigEnough(rect)) S.masks = L.setRect(d.base, e.m.id, rect);
  }
  // Ein kurzer Tipp wählt die oberste Abdeckung an dieser Stelle oder hebt die Auswahl auf
  function dropCover(p, ok) {
    const d = coverDraft, tap = Math.hypot(p[0] - d.from[0], p[1] - d.from[1]) < 10 * stage.width / stage.clientWidth && d.far !== true; coverDraft = null;
    const css = stage.clientWidth / stage.width, fresh = !d.edit && S.masks !== d.base && S.masks[S.masks.length - 1], [, , iw, ih] = panels[d.slot].image;
    if (!ok || tap || (fresh && Math.min(fresh.rect[2] * iw, fresh.rect[3] * ih) * css < 6)) S.masks = d.base;
    if (!ok) return;
    if (!tap && !d.edit && shape === 'lines' && S.masks !== d.base) { const r = S.masks[S.masks.length - 1].rect; S.masks = d.base; addColumn(d.slot, r); if (S.masks.length > d.base.length + 1) keepUndo(d.base); return; }
    if (tap) { const m = [...d.base].reverse().find(k => k.slot === d.slot && L.covers(k, ...d.pts[0])); S.sel = m ? m.id : d.edit ? S.sel : null; }
    else if (S.masks === d.base) toast(t('tooSmall'));
    else if (!d.edit && S.tour < 0 && !coverHinted) { coverHinted = true; toast(t('coverEdit')); }
  }
  // Ein Schritt zurück beim Abdecken in der Stunde. Gilt nur, solange danach nichts anderes geändert wurde.
  const keepUndo = before => { S.removed = { before, after: S.masks }; };
  // ---------- Timer ----------
  // S.timer: { end } läuft, { left } angehalten, beides in Millisekunden
  const timeLeft = () => Math.max(0, S.timer.left !== undefined ? S.timer.left : S.timer.end - Date.now());
  const clock = () => { if (!S.timer) return null; const s = Math.ceil(timeLeft() / 1000); return { text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, done: !s }; };
  let gong = null, shownTime = '';
  function tick() {
    const c = clock(); if (!c) { clearInterval(ticker); ticker = 0; shownTime = ''; return; }
    if (c.text === shownTime) return;
    shownTime = c.text; $('timernow').textContent = c.text; drawStage();
    if (c.done && S.timer.end) { const late = Date.now() - S.timer.end; S.timer = { left: 0 }; if (late < 3000 && prefs.gong !== false) ring(); toast(t('timerDone')); paint(); }
  }
  function setTimer(v) { S.timer = v; shownTime = ''; if (v && !ticker) ticker = setInterval(tick, 200); tick(); paint(); }
  // Drei weiche Töne, ohne Tondatei
  function ring() {
    if (!gong) return;
    try { for (const i of [0, 1, 2]) { const o = gong.createOscillator(), g = gong.createGain(), a = gong.currentTime + i * 0.45; o.frequency.value = 660; g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.4, a + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.4); o.connect(g).connect(gong.destination); o.start(a); o.stop(a + 0.42); } } catch (e) { /* Ohne Ton geht es auch */ }
  }
  function paintTimer() {
    const on = !!S.timer; $('timerrun').hidden = !on; $('timerpick').hidden = on; $('timerlead').textContent = t(on ? 'timerRun' : 'timerLead');
    if (on) { label($('timerhold'), t(S.timer.left !== undefined ? 'timerGo' : 'timerHold')); $('timerhold').hidden = !timeLeft(); }
    $('timersound').setAttribute('aria-pressed', prefs.gong !== false); $('timer').setAttribute('aria-pressed', on);
  }
  function setPhase(p) {
    S.phase = p; if (p === 'live') { S.began = true; countTrial(); S.covering = false; } // jetzt soll Antippen aufdecken
    if (p === 'live' && S.t0 && !S.prep) S.prep = Math.round((Date.now() - S.t0) / 1000);
    paint();
  }
  // ---------- Einführung ----------
  // Vier Handgriffe zum Mitmachen. Jeder Schritt gilt als erledigt, sobald er wirklich geklappt hat.
  const TOUR = [() => S.masks.length > 0, () => S.phase === 'live', () => S.reveal.open.length > 0, () => S.lasered];
  function paintTour() {
    if (S.tour > 0 && S.tour < 3 && !S.masks.length) S.tour = 0;
    while (S.tour >= 0 && S.tour < TOUR.length && TOUR[S.tour]()) S.tour++;
    const on = S.tour >= 0, end = S.tour === TOUR.length; $('coach').hidden = !on;
    $('covering').classList.toggle('point', S.tour === 0 && !S.covering); $('pause').classList.toggle('point', on && S.tour > 0 && !end && S.phase !== 'live');
    if (!on) return;
    const text = (end ? '' : `${S.tour + 1}/${TOUR.length} `) + t('tour' + (S.tour === 0 && S.covering ? '0b' : S.tour)); if ($('coachtext').textContent !== text) $('coachtext').textContent = text;
    $('coachend').textContent = t(end ? 'tourDone' : 'tourSkip'); $('coachend').classList.toggle('primary', end);
  }
  // Pause sofort, danach muss neu freigegeben werden
  function interrupt() { if (S.screen === 'teach' && S.phase === 'live') setPhase('paused'); }
  function reveal(next) { if (S.phase !== 'paused') { S.reveal = next; paint(); } }

  const touches = new Map(); let grab = null, tapOk = false, pinch = 0, line = null, coverDraft = null, pinched = false, hold = 0, laser = '', outPanels = {};
  const inkAt = (k, [x, y]) => { const i = panels[k].image; return [(x - i[0]) / i[2], (y - i[1]) / i[3]]; };
  const stage = $('stage'), pos = e => { const r = stage.getBoundingClientRect(), d = stage.width / r.width; return [(e.clientX - r.left) * d, (e.clientY - r.top) * d]; };
  const panelAt = (x, y) => Object.keys(panels).find(k => L.contains(panels[k].frame, x, y, 0));
  /* Laserpunkt: lange drücken oder Knopf „Laser“, der Punkt folgt dem Finger, Loslassen löscht ihn.
     Beim Finger sitzt er ein Stück darüber, sonst wäre er unter der Fingerkuppe nicht zu sehen. Er liegt über dem Bild und wird nie Teil davon.
     Der Beamer hat andere Maße, deshalb wird die Stelle im Bild übertragen und nicht die Stelle auf dem Schirm. */
  const aim = (e, p) => e.pointerType === 'touch' ? [p[0], p[1] - 56 * stage.width / stage.clientWidth] : p;
  function laserAt(p) {
    const k = panelAt(...p); if (k) laser = k;
    const f = panels[laser] && panels[laser].frame; if (!f) return laserOff(); S.lasered = true;
    const clamp = (v, a, n) => Math.min(a + n, Math.max(a, v)), d = stage.width / stage.clientWidth, dot = $('laser');
    const x = clamp(p[0], f[0], f[2]), y = clamp(p[1], f[1], f[3]);
    dot.style.transform = `translate(${stage.offsetLeft + x / d}px,${stage.offsetTop + y / d}px)`; dot.hidden = false;
    const o = outPanels[laser]; if (S.phase !== 'live' || O.status !== 'confirmed' || !o) return;
    const [a, b] = inkAt(laser, [x, y]);
    O.laser(clamp(o.image[0] + a * o.image[2], o.frame[0], o.frame[2]) / O.W, clamp(o.image[1] + b * o.image[3], o.frame[1], o.frame[3]) / O.H);
  }
  function laserOff() { clearTimeout(hold); hold = 0; if (!laser) return; laser = ''; $('laser').hidden = true; O.laser(-1, -1); }
  function zoomAt(x, y, f) {
    const p = panels[panelAt(x, y)] || Object.values(panels)[0]; if (!p) return;
    S.view = L.zoomView(S.view, f, x, y, { image: p.image, frame: p.whole || p.frame });
    drawStage(true);
  }
  function pan(dx, dy) {
    const p = Object.values(panels)[0]; if (!p || S.view.scale <= 1) return;
    S.view = L.panView(S.view, dx, dy, p);
    drawStage(true);
  }
  /* Hilfen verschieben: innen bewegt, an der Ecke ändert es die Größe, daneben zieht man eine neue Stelle auf.
     Beim Lesefenster ändert die Unterkante die Höhe. Beim Schieber folgt die Trennlinie dem Finger. */
  function grabAid(p) {
    const a = S.aid, k = panelAt(...p), near = 24 * stage.width / stage.clientWidth; if (!a) return null;
    if (a.kind === 'swipe') return panels.A && panels.A.span ? { kind: 'swipe', from: p[0], split: a.split } : null;
    if (!k) return null;
    const [u, v] = inkAt(k, p), i = panels[k].image;
    if (a.kind === 'read') return Math.abs(v - a.y - a.h) * i[3] < near ? { kind: 'size', slot: k } : { kind: 'read', slot: k, dy: a.y - v };
    if (k === a.slot) {
      const [x, y, w, h] = a.rect, c = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]], d = c.map(q => Math.hypot((q[0] - u) * i[2], (q[1] - v) * i[3])), n = d.indexOf(Math.min(...d));
      if (d[n] < near) return { kind: 'draw', slot: k, at: c[3 - n] };
      if (L.contains(a.rect, u, v, 0)) return { kind: 'move', slot: k, from: a.rect, at: [u, v] };
    }
    return { kind: 'draw', slot: k, at: [u, v] };
  }
  function moveAid(g, p) {
    const a = S.aid; if (!a) return;
    if (g.kind === 'swipe') { const s = panels.A && panels.A.span; if (s) S.aid = { ...a, split: L.clamp(g.split + (p[0] - g.from) / s[1], 0, 1) }; }
    else {
      if (!panels[g.slot]) return;
      const [u, v] = inkAt(g.slot, p);
      if (g.kind === 'size') S.aid = { ...a, h: L.clamp(v - a.y, 0.03, 1 - a.y) };
      else if (g.kind === 'read') S.aid = { ...a, y: L.clamp(v + g.dy, 0, 1 - a.h) };
      else { const r = g.kind === 'move' ? L.moveRect(g.from, u - g.at[0], v - g.at[1]) : L.rectFromPoints(g.at[0], g.at[1], u, v); if (r[2] >= 0.03 && r[3] >= 0.02) S.aid = { ...a, slot: g.slot, rect: r }; }
    }
    drawStage(true);
  }
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button) return;
    if (S.more) { S.more = false; return paint(); } // erst das Menü schließen
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* Zeiger schon weg */ }
    if (e.isPrimary) touches.clear(); // ein verlorenes Loslassen darf nicht als zweiter Finger zählen
    const p = pos(e); touches.set(e.pointerId, { p, from: p, moved: false });
    // Sobald ein zweiter Finger dazukommt, öffnet diese Geste nichts mehr.
    tapOk = touches.size === 1; pinched = touches.size > 1 || (pinched && !e.isPrimary); pinch = 0; laserOff();
    if (tapOk && !S.pen && !S.covering && S.phase !== 'paused' && panelAt(...p)) {
      const start = () => { const f = touches.get(e.pointerId); if (!f || f.moved || touches.size > 1) return; tapOk = false; grab = null; laser = panelAt(...f.p) || panelAt(...p); laserAt(aim(e, f.p)); };
      if (S.pointer) { start(); return; }
      hold = setTimeout(start, 350);
    }
    grab = touches.size === 1 && !S.pen && !S.covering && S.phase !== 'paused' ? grabAid(p) : null;
    if (line && touches.size > 1) { S.strokes = S.strokes.filter(k => k !== line); line = null; }
    if (coverDraft && touches.size > 1) { S.masks = coverDraft.base; coverDraft = null; drawStage(true); }
    const m = S.covering && S.phase !== 'paused' && touches.size === 1 && panelAt(...p);
    if (m) coverDraft = startCover(m, p);
    const k = S.pen && S.phase !== 'paused' && touches.size === 1 && panelAt(...p);
    // Die Breite des Textmarkers richtet sich nach dem Bild. Wer hineinzoomt, markiert feiner.
    if (k) { line = { slot: k, kind: ink.kind, color: ink[tint()], w: 0.05 * Math.min(stage.width, stage.height) / panels[k].image[3], pts: [inkAt(k, p)] }; S.strokes = [...S.strokes, line]; drawStage(true); }
  });
  stage.addEventListener('pointermove', e => {
    const f = touches.get(e.pointerId); if (!f || S.phase === 'paused') return;
    const old = f.p; f.p = pos(e);
    if (laser) return laserAt(aim(e, f.p));
    if (coverDraft) { if (Math.hypot(f.p[0] - f.from[0], f.p[1] - f.from[1]) >= 10 * stage.width / stage.clientWidth) coverDraft.far = true; if (coverDraft.far) dragCover(f.p); drawStage(true); return; }
    if (line) { const q = inkAt(line.slot, f.p); if (L.twoPoint(line.kind)) line.pts = [line.pts[0], q]; else line.pts.push(q); drawStage(true); return; }
    if (touches.size === 2) {
      const [a, b] = [...touches.values()].map(k => k.p), dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dist / pinch);
      pinch = dist;
      pan((f.p[0] - old[0]) / 2, (f.p[1] - old[1]) / 2);
    } else if (touches.size === 1) {
      if (tapOk && Math.hypot(f.p[0] - f.from[0], f.p[1] - f.from[1]) > 10 * (window.devicePixelRatio || 1)) tapOk = false;
      // Ein Finger liegt nie ganz still. Das Halten bricht erst ab, wenn wirklich etwas verschoben wird.
      const free = Math.hypot(f.p[0] - f.from[0], f.p[1] - f.from[1]) > (hold ? 18 : 10) * (window.devicePixelRatio || 1);
      if (free && (grab || S.view.scale > 1)) f.moved = true;
      if (!f.moved) return;
      if (grab) moveAid(grab, f.p); else pan(f.p[0] - old[0], f.p[1] - old[1]);
    }
  });
  function lift(e, ok) {
    const f = touches.get(e.pointerId); if (!f) return;
    const lasered = !!laser; touches.delete(e.pointerId); pinch = 0; laserOff();
    if (touches.size) return;
    grab = null;
    if (line) {
      const k = line, [a, b] = k.pts; line = null;
      if (L.twoPoint(k.kind) && (!b || Math.hypot(f.p[0] - f.from[0], f.p[1] - f.from[1]) < 12 * stage.width / stage.clientWidth)) { S.strokes = S.strokes.filter(q => q !== k); toast(t('markSmall')); }
      // In der Vorschau gezeichnet heißt vorbereitet: bleibt erhalten und liegt unter den Abdeckungen
      else if (S.phase === 'preview') { k.keep = true; if (!inkHinted) { inkHinted = true; toast(t('markKeep')); } }
      return paint();
    }
    if (coverDraft) { dropCover(f.p, ok); return paint(); }
    if (S.pen || S.pointer) return paint();
    // Wischen blättert, aber nur mit einem Finger, ohne Zoom und ohne Hilfe
    const dx = (f.p[0] - f.from[0]) * stage.clientWidth / stage.width, dy = (f.p[1] - f.from[1]) * stage.clientWidth / stage.width;
    if (ok && e.pointerType === 'touch' && !pinched && !lasered && !S.aid && !S.covering && S.view.scale <= 1 && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) return flip(dx < 0 ? 1 : -1);
    if (ok && tapOk) tapStage(...f.p); else paint();
  }
  stage.addEventListener('pointerup', e => lift(e, true));
  stage.addEventListener('pointercancel', e => lift(e, false));
  stage.addEventListener('contextmenu', e => e.preventDefault()); // langes Drücken gehört dem Laserpunkt
  stage.addEventListener('wheel', e => { e.preventDefault(); if (S.phase !== 'paused') { zoomAt(...pos(e), Math.exp(-e.deltaY * 0.002)); $('zoomout').hidden = S.view.scale <= 1; } }, { passive: false });
  function tapStage(x, y) {
    const k = panelAt(x, y); if (!k || S.phase === 'paused') return;
    const [ix, iy, iw, ih] = panels[k].image, a = S.aid, v = (y - iy) / ih;
    // Was die Hilfe gerade zudeckt, lässt sich nicht antippen
    if (panels[k].lens && L.contains(panels[k].lens, x, y, 0)) return;
    if (a && a.kind === 'read' && (v > a.y + a.h || (!a.keep && v < a.y))) return;
    const m = [...shown()].reverse().find(q => q.slot === k && L.covers(q, (x - ix) / iw, (y - iy) / ih));
    if (m) reveal(L.tap(shown(), S.reveal, m.id, S.staggered));
  }

  // ---------- Anzeige ----------
  function toast(msg) { $('toast').textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3500); }
  function calm() { clearTimeout(sureTimer); delete $('all').dataset.sure; delete $('droppage').dataset.sure; label($('droppage'), t('dropPage')); label($('all'), t('revealAll')); }
  function chip(label, data, attrs) { return `<button ${data} ${attrs || ''}>${label}</button>`; }
  function maskHint() {
    const n = L.stepNumbers(S.masks).length;
    if (S.check) return t('checkHint');
    if (!n) return t(S.kind === 'compare' ? 'maskHint' : 'maskHint1');
    const both = used().length > 1 && PAIR.every(s => S.slots[s].image);
    if (!both) return t(n === 1 ? 'plain1' : 'plain', { n });
    const alone = L.stepNumbers(S.masks).filter(k => new Set(S.masks.filter(m => m.step === k).map(m => m.slot)).size < 2);
    if (!alone.length) return t(n === 1 ? 'coupled1' : 'coupled', { n });
    return used().map(slot => [slot, alone.filter(k => S.masks.some(m => m.step === k && m.slot === slot))])
      .filter(([, l]) => l.length).map(([slot, l]) => t('lonely', { slot, n: l.join(', ') })).join(' ');
  }
  function paint() {
    const { screen } = S, prep = screen === 'clean' || screen === 'mask';
    document.body.dataset.screen = screen;
    const single = used().length > 1 && (S.full || narrow.matches);
    document.body.classList.toggle('full', S.full && (prep || screen === 'teach'));
    document.body.classList.toggle('single', prep && single);
    document.documentElement.lang = i18n.lang;
    const all = ways || !simple(); $('ways').hidden = !all; $('moreways').hidden = all; $('exbox').hidden = !(ideas || !simple()); $('exstart').hidden = !$('exbox').hidden; paintExamples(); $('tourstart').hidden = !!prefs.tour;
    $('mode').classList.toggle('extra', !S.staggered); $('third').classList.toggle('extra', !S.third); for (const k of ['sheet3', 'sheet4']) $(k).classList.toggle('extra', S.kind !== 'cloze');
    document.querySelectorAll('[data-l]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.l)); });
    document.querySelectorAll('[data-t]').forEach(e => label(e, t(e.dataset.t)));
    $('home').setAttribute('aria-label', t('brandHome'));
    if ($('setdlg').open) paintSettings(); if ($('textdlg').open) readText($('textbody').dataset.kind);
    $('start').hidden = screen !== 'start'; $('prep').hidden = !prep; $('teach').hidden = screen !== 'teach';
    $('clozeview').hidden = screen !== 'text' && screen !== 'gaps';
    const beam = t(O.status === 'confirmed' ? 'outSep' : O.status === 'none' ? 'outMirror' : 'outTest'), short = beam.split(': ')[1];
    $('out').textContent = short && screen === 'teach' && narrow.matches ? short[0].toUpperCase() + short.slice(1) : beam; $('out').setAttribute('aria-label', beam);
    document.body.dataset.phase = screen === 'teach' ? S.phase : ''; $('quit').hidden = screen !== 'teach'; $('settings').hidden = screen === 'teach';
    $('status').textContent = screen === 'start' ? '' : screen === 'clean' ? t('cleanTitle') : screen === 'mask' ? t('maskTitle') : screen === 'teach' ? t(S.phase) : t('clozeTitle');
    if (screen === 'start') { paintTemplates(); drawDemo(); }
    if (screen === 'text' || screen === 'gaps') paintCloze();
    paintQuestions();
    if (screen === 'teach' && (!S.covering || !S.masks.some(m => m.id === S.sel))) S.sel = null;
    $('langquick').hidden = screen !== 'start'; $('langquick').textContent = i18n.lang === 'de' ? 'EN' : 'DE'; $('langquick').lang = i18n.lang === 'de' ? 'en' : 'de'; $('langquick').setAttribute('aria-label', i18n.lang === 'de' ? 'English' : 'Deutsch');
    if ($('tooldlg').open) paintToolbox();
    paintTools(); markPro(); if ($('prodlg').open) paintShop();
    if (prep) {
      const m = S.masks.find(k => k.id === S.sel), n = L.stepNumbers(S.masks).length;
      const one = S.kind === 'cover', free = one && !S.template;
      $('direct').hidden = !free; $('direct').disabled = !S.slots.A.image; $('tomask').textContent = t(one ? 'toCover' : 'toMask'); $('tomask').classList.toggle('primary', !free);
      $('hint').textContent = screen === 'mask' ? maskHint() : SLOTS.some(s => S.slots[s].image) ? t(S.tool + 'Hint') : t('photosHint');
      if (screen === 'mask' && S.reading) $('hint').textContent = t('ocrBusy'); else if (screen === 'mask' && Object.keys(S.words).length && !S.check) $('hint').textContent = t('ocrHint') + ' ' + (n ? maskHint() : t('ocrHand')) /* gleich lang, sonst springt das Bild zwischen zwei Tipps */;
      $('hint').toggleAttribute('data-two', screen === 'mask' && !!Object.keys(S.words).length); $('ocr').disabled = S.reading; $('ocrtext').hidden = !S.words.A || S.kind !== 'cover';
      $('third').hidden = S.kind !== 'compare' || !(S.third || PAIR.every(s => S.slots[s].image)); $('third').textContent = t(S.third ? 'thirdOff' : 'thirdOn');
      document.querySelectorAll('[data-a=tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.tool));
      document.querySelectorAll('[data-a=undo]').forEach(b => { b.disabled = !S.undo.length; });
      document.querySelectorAll('[data-a=toMask]').forEach(b => { b.disabled = !SLOTS.some(s => S.slots[s].image); });
      $('selbar').toggleAttribute('data-off', !m);
      if (m) {
        const alone = S.masks.filter(k => k.step === m.step).length === 1;
        $('stepchips').innerHTML = L.stepNumbers(S.masks).map(k => chip(k, `data-a="setstep" data-v="${k}"`, `aria-pressed="${k === m.step}"`)).join('')
          + (alone ? '' : chip(t('newStep'), `data-a="setstep" data-v="${n + 1}"`));
        document.querySelector('[data-a=earlier]').disabled = m.step === 1;
        document.querySelector('[data-a=later]').disabled = m.step === n;
      }
      $('save').disabled = $('sheet1').disabled = $('keep1').disabled = !n;
      $('toteach').textContent = t(S.check ? 'toTeachChecked' : 'toTeach');
      document.querySelectorAll('.tabs button').forEach(b => {
        b.setAttribute('aria-pressed', b.dataset.v === S.side);
        b.textContent = b.dataset.v + (S.slots[b.dataset.v].image ? '' : ' +');
        b.hidden = !used().includes(b.dataset.v) || (screen === 'mask' && !S.slots[b.dataset.v].image);
      });
      for (const s of SLOTS) {
        const has = !!S.slots[s].image, box = $('ed' + s).parentElement;
        box.hidden = !used().includes(s) || (screen === 'mask' && !has) || (single && s !== S.side);
        box.classList.toggle('alone', used().length < 2);
        box.querySelector('.add').hidden = has; $('ed' + s).hidden = !has;
        box.querySelectorAll('.clean,.zoom,.fullbtn').forEach(b => { b.hidden = !has; });
        const big = editors[s].scale > 1.001, hand = box.querySelector('.hand');
        box.querySelector('.tone').setAttribute('aria-pressed', !!S.slots[s].raw);
        hand.hidden = !has || !big; hand.setAttribute('aria-pressed', S.hand);
        box.querySelector('.zoom').hidden = !has || !big;
        label(box.querySelector('.fullbtn'), t(S.full ? 'fullOut' : 'fullOn'), S.full ? 'small' : 'full');
        box.querySelector('small').hidden = S.kind !== 'compare';
      }
      $('panels').classList.toggle('three', document.querySelectorAll('.panel:not([hidden])').length === 3);
      $('panels').classList.toggle('solo', document.querySelectorAll('.panel:not([hidden])').length === 1);
      SLOTS.forEach(s => editors[s].draw());
    }
    if (screen === 'teach') {
      paintTour();
      const bare = !S.masks.length, deck = S.pages.length, further = S.page < deck - 1; for (const k of ['cover', 'chips', 'all', 'sheet4']) $(k).hidden = bare;
      $('back').hidden = $('next').hidden = bare && !deck; if (deck && S.phase !== 'paused') S.pages[S.page].seen = true;
      $('deck').hidden = !deck; $('decknow').textContent = `${S.page + 1} / ${deck}`; $('deckback').disabled = !S.page; $('deckon').disabled = !further; $('droppage').hidden = !deck; if (!$('droppage').dataset.sure) label($('droppage'), t('dropPage'));
      $('newphoto').disabled = $('newphoto2').disabled = count() >= MAX;
      const photo = S.kind === 'cover'; $('newphoto').hidden = !bare || !photo; $('newphoto2').hidden = bare || !photo; $('photoedit').hidden = S.kind === 'cloze';
      label($('edit'), t(S.kind === 'cloze' ? 'editGaps' : 'editMasks')); $('unfull').hidden = !S.full;
      if ($('chips').parentElement !== (narrow.matches ? $('more') : $('next').parentElement)) narrow.matches ? $('more').prepend($('chips')) : $('pause').before($('chips'));
      $('more').hidden = !S.more || S.full; $('moretools').setAttribute('aria-expanded', S.more); $('moretools').setAttribute('aria-pressed', S.more);
      $('covering').hidden = S.kind !== 'cover'; $('covering').setAttribute('aria-pressed', S.covering);
      const off = S.phase === 'paused', p = L.progress(shown(), S.reveal), aid = S.aid;
      label($('pause'), t(S.phase === 'live' ? 'pause' : off ? 'resume' : 'show'), S.phase === 'live' ? 'pause' : 'show');
      $('pause').classList.toggle('primary', S.phase !== 'live');
      $('next').classList.toggle('primary', S.phase === 'live');
      $('next').disabled = off || (p.done === p.total && !further); $('back').disabled = off || (!S.reveal.past.length && !(deck && S.page));
      $('next').textContent = t(p.done === p.total && further ? 'nextPhoto' : 'next');
      $('cover').disabled = off || (!S.reveal.open.length && S.strokes.every(k => k.keep)); $('all').disabled = off || p.done === p.total;
      $('shuffle').hidden = !!S.promptKeys || p.total < 2; $('shuffle').setAttribute('aria-pressed', L.mixed(S.masks)); paintTimer();
      $('mode').hidden = !PAIR.every(s => S.slots[s].image);
      $('pen').setAttribute('aria-pressed', S.pen); $('pen').disabled = $('covering').disabled = $('pointer').disabled = off; $('pointer').setAttribute('aria-pressed', S.pointer); $('penundo').hidden = !S.strokes.length || (!S.pen && S.strokes.every(k => k.keep)); $('penundo').disabled = off;
      $('aids').setAttribute('aria-expanded', S.tools); $('aids').setAttribute('aria-pressed', !!aid); $('aids').disabled = off;
      $('aidbar').hidden = !S.tools || off; $('swipe').hidden = !PAIR.every(s => S.slots[s].image);
      document.querySelectorAll('[data-a=aid]').forEach(b => b.setAttribute('aria-pressed', !!aid && aid.kind === b.dataset.v));
      document.querySelectorAll('#aidbar .read').forEach(b => { b.hidden = !aid || aid.kind !== 'read'; }); $('readkeep').setAttribute('aria-pressed', !!aid && !!aid.keep);
      $('showc').hidden = !S.slots.C.image; label($('showc'), t(S.showC ? 'hideC' : 'showC')); $('showc').disabled = off;
      $('bank').hidden = S.kind !== 'cloze'; $('bank').setAttribute('aria-pressed', S.bank);
      $('rounds').hidden = !S.rounds;
      if (S.rounds) $('rounds').innerHTML = `<span>${t('round')}</span>` + S.rounds.map((_, i) => chip(i + 1, `data-a="round" data-v="${i}"`, `aria-pressed="${i === S.round}"`)).join(''); $('zoomout').hidden = S.view.scale <= 1;
      document.querySelectorAll('[data-a=mode]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === '1') === S.staggered));
      $('chips').innerHTML = L.stepNumbers(shown()).map(k => {
        const g = shown().filter(m => m.step === k), o = g.filter(m => L.isOpen(S.reveal, m.id)).length;
        const s = o === g.length ? 'open' : o ? 'part' : 'closed';
        return chip(k, `data-a="step" data-v="${k}" data-s="${s}"`, `aria-label="${t({ open: 'stepOpen', part: 'stepPart', closed: 'stepClosed' }[s], { n: k })}" ${off ? 'disabled' : ''}`);
      }).join('');
      stage.setAttribute('aria-label', off ? t('paused') : `${scene().prompt} ${p.done} / ${p.total}`);
      if (!$('all').dataset.sure) label($('all'), t('revealAll'));
      drawStage();
    }
  }
  // Formen fürs Abdecken, Werkzeuge und Farben fürs Markieren
  function paintTools() {
    const pickers = (a, list, now, names) => list.map(k => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === now}" aria-label="${t(names + k)}" title="${t(names + k)}">${icon(k)}<span>${t(names + k)}</span></button>`).join('');
    const shapes = pickers('shape', [...L.SHAPES, 'lines'], shape, 'shape_'); $('shapes').innerHTML = shapes; const sel = S.masks.find(m => m.id === S.sel), gone = S.removed && S.removed.after === S.masks, now = sel ? sel.color || 'orange' : tapeColor();
    const tapes = L.TAPES.map(k => `<button data-a="tape" data-v="${k}" aria-pressed="${k === now}" aria-label="${t('tape_' + k)}" style="--ink:${theme.tape(k)[0]}"></button>`).join(''); $('tapes').innerHTML = tapes;
    $('shapebar').innerHTML = (sel ? `<button id="coverdel" data-a="coverdel" data-i="bin" data-now="1">${icon('bin')}<span>${t('coverDel')}</span></button><p>${t('coverSel')}</p>` : `<div class="seg" role="group" aria-label="${t('shape')}">${shapes}</div>` + (gone ? `<button data-a="coverback" data-i="undo" data-now="1">${icon('undo')}<span>${t('undo')}</span></button>` : `<button class="extra" data-a="usetool" data-v="ocr" data-i="text" data-now="1">${icon('text')}<span>${t('ocr')}</span></button>`)) + `<div class="dots" role="group" aria-label="${t('tapeColour')}">${tapes}</div>`;
    $('inkkinds').innerHTML = pickers('inkkind', L.MARKS, ink.kind, 'mark_');
    const fill = tint() === 'fill'; $('inks').innerHTML = L.INKS.map(k => `<button data-a="ink" data-v="${k}" aria-pressed="${k === ink[tint()]}" aria-label="${t((fill ? 'fill_' : 'ink_') + k)}" style="--ink:${theme.INK[k][fill ? 1 : 0]}"></button>`).join('');
    const on = S.screen === 'teach' && S.phase !== 'paused'; $('shapebar').hidden = !on || !S.covering; $('inkbar').hidden = !on || !S.pen; $('inkclear').disabled = !S.strokes.length;
  }
  // ---------- Alle Werkzeuge ----------
  /* Jedes Werkzeug mit einem Satz dazu. Antippen startet es, auch wenn es auf einer anderen Seite wohnt.
     where: 'class' läuft in der Stunde, 'photo' bei Zuschneiden und Schwärzen, 'mask' beim Bearbeiten der Abdeckungen */
  const TOOLBOX = [
    ['class', 'covering', 'cover', 'covering'], ['class', 'pen', 'marker', 'marking'], ['class', 'pointer', 'laser', 'pointer'], ['class', 'shuffle', 'shuffle', 'shuffle'], ['class', 'timer', 'clock', 'timer'],
    ['class', 'spot', 'spot', 'spot'], ['class', 'lens', 'aids', 'lens'], ['class', 'read', 'read', 'read'], ['class', 'swipe', 'swipe', 'swipe'],
    ['photo', 'crop', 'crop', 'crop'], ['photo', 'warp', 'warp', 'warp'], ['photo', 'redact', 'redact', 'redact'], ['photo', 'tone', 'tone', 'tone'],
    ['mask', 'ocr', 'text', 'ocr'], ['any', 'sheet', 'sheet', 'sheet'], ['any', 'save', 'masks', 'save']];
  // Grund, warum ein Werkzeug gerade nicht geht. '' heißt bereit, null heißt: passt nicht zu dieser Art von Stunde.
  function toolState([where, v]) {
    const pair = PAIR.every(s => S.slots[s].image), any = SLOTS.some(s => S.slots[s].image);
    if ((v === 'covering' && S.kind !== 'cover') || (v === 'swipe' && S.kind !== 'compare') || (S.kind === 'cloze' && ['photo', 'mask'].includes(where)) || (S.kind === 'cloze' && v === 'save')) return null;
    if (v === 'shuffle' && S.promptKeys) return null; // feste Fragen gehören zu festen Schritten
    if (!any) return 'toolPhoto';
    if (v === 'shuffle' && L.stepNumbers(S.masks).length < 2) return 'toolSteps';
    if (v === 'swipe' && !pair) return 'toolPair';
    if (where === 'any') return S.masks.length ? '' : 'toolCover';
    return where !== 'class' || S.screen === 'teach' || (S.kind === 'cover' && !S.template) || (S.screen === 'mask' && S.masks.length) ? '' : 'toolLesson';
  }
  // Beispiele auf der Startseite: [Aktion, Wert, Symbol, Name]
  const SAMPLES = [['sample', 'vocab', 'text', 'exVocab'], ['sample', 'water', 'text', 'exWater'], ['sample', 'words', 'marker', 'exWords'], ['german', '', 'text', 'startGerman'], ['scene', 'english', 'swipe', 'startEnglish'],
    ['sample', 'mental', 'round', 'exMental'], ['demo', '', 'cover', 'startOneDemo'], ['math', '', 'swipe', 'startMath'], ['scene', 'biology', 'swipe', 'startBiology'], ['scene', 'physics', 'swipe', 'startPhysics'], ['sample', 'puzzle', 'tools', 'exPuzzle'], ['photos', '', 'photo', 'startPhotos']];
  function paintExamples() {
    if ($('exbox').hidden || $('exlist').lang === i18n.lang) return;
    $('exlist').lang = i18n.lang; $('exlist').innerHTML = SAMPLES.map(([a, v, i, name]) => `<button data-a="${a}" data-v="${v}">${icon(i)}<span><b>${t(name)}</b><small>${t('about_' + (v || a))}</small></span></button>`).join('');
  }
  function paintToolbox() {
    const head = { class: 'toolsClass', photo: 'toolsPhoto', mask: 'toolsOther', any: 'toolsOther' }; let last = '';
    $('toollist').innerHTML = TOOLBOX.map(k => {
      const why = toolState(k), h = t(head[k[0]]); if (why === null) return '';
      const title = h === last ? '' : `<h3>${h}</h3>`; last = h;
      return title + `<button data-a="usetool" data-v="${k[1]}" ${why ? 'disabled' : ''}>${icon(k[2])}<span><b>${t(k[3])}</b><small>${t(why || 'about_' + k[1])}</small></span></button>`;
    }).join(''); markPro();
  }
  function paintCloze() {
    const gaps = S.screen === 'gaps';
    $('text').hidden = gaps; $('words').hidden = !gaps;
    $('phototext').disabled = $('text').readOnly = S.reading;
    $('clozehint').textContent = t(S.reading ? 'ocrBusy' : gaps ? 'gapsHint' : 'textHint');
    document.querySelectorAll('#clozeview .textonly').forEach(e => { e.hidden = gaps; });
    document.querySelectorAll('#clozeview .gapsonly').forEach(e => { e.hidden = !gaps; });
    if (gaps) paintWords(); else if ($('text').value !== S.text) $('text').value = S.text;
    $('sheet2').disabled = $('keep2').disabled = !S.gaps.length; $('togaps').disabled = !S.text.trim(); $('clozeteach').disabled = !S.gaps.length;
  }
  function paintQuestions() {
    const v = S.question !== null ? S.question : S.promptKeys ? t(S.promptKeys[0]) : standard();
    document.querySelectorAll('.question').forEach(q => { q.placeholder = S.kind === 'cover' ? t('questionNone') : ''; if (document.activeElement !== q) q.value = v; });
  }
  function paintTemplates() {
    $('lessons').hidden = !lessons.length;
    $('lessons').innerHTML = `<h2>${t('lessons')}</h2>` + lessons.map(l => `<div><button data-a="lesson" data-v="${l.id}"></button><button data-a="lessonoff" data-v="${l.id}">${t('remove')}</button></div>`).join('');
    lessons.forEach((l, i) => { $('lessons').querySelectorAll('[data-a=lesson]')[i].textContent = l.state ? t(l.state === 'locked' ? 'lessonLocked' : 'lessonLost') : l.name; }); // Name ist Eingabe, nie HTML
    const list = V.load();
    $('templates').hidden = !list.length;
    $('templates').innerHTML = `<h2>${t('templates')}</h2>` + list.map((k, i) => { const r = V.read(k);
      return `<div><button data-a="template" data-v="${i}">${t(r.steps === 1 ? 'template1' : 'templateN', { n: r.steps, s: r.slots.join(' + ') })}</button><button data-a="templateoff" data-v="${i}">${t('remove')}</button></div>`; }).join('');
  }
  async function refreshLessons() { lessons = await D.list(); if (S.screen === 'start') paintTemplates(); }
  function drawDemo() {
    const c = $('demo'), d = window.devicePixelRatio || 1; if (!c.clientWidth) return;
    c.width = c.clientWidth * d; c.height = c.clientHeight * d;
    const m = examples.math(i18n.lang), masks = m.masks.filter(k => k.slot === 'A'), s = L.next(masks, L.closed(), false);
    R.classView(c, { slots: { A: { image: m.slots.A.image } }, masks, state: s, view: HOME, prompt: '', progress: L.progress(masks, s) });
  }

  // ---------- Klassenbildschirm ----------
  let outInfo = { status: 'none', reason: '', code: 0 };
  function paintOut() {
    const b = $('outbody'), { status, reason, code } = outInfo, btn = (key, a, cls) => `<button class="${cls || ''}" data-a="${a}">${t(key)}</button>`;
    if (status === 'testing') {
      const nums = new Set([code]); while (nums.size < 3) nums.add(10 + Math.floor(Math.random() * 90));
      b.innerHTML = `<p><b>${t('outAsk')}</b></p><div class="nums">${[...nums].sort().map(n => `<button data-a="outcode" data-v="${n}">${n}</button>`).join('')}</div><p>${t('outAskHint')}</p><div class="stack">${btn('outNothing', 'outoff')}</div>`;
    } else b.innerHTML = `<p>${t(status === 'confirmed' ? 'outOk' : status === 'connecting' ? 'outConnecting' : 'outNone')}</p>${reason ? `<p><b>${t('r_' + reason)}</b></p>` : ''}<div class="stack">${
      status === 'none' ? btn('outTry', 'outtry', 'primary') : btn('outOff', 'outoff')}${btn('close', 'closedlg')}</div>`;
  }
  O.onChange(info => {
    const was = outInfo.status; outInfo = info;
    if (info.status === 'none' && was === 'confirmed') { interrupt(); if (info.reason) toast(t('r_' + info.reason)); }
    // Nach neuer Verbindung nie automatisch weiterzeigen
    if (info.status === 'confirmed') interrupt();
    if ($('outdlg').open) paintOut();
    paint();
  });

  // ---------- Bedienung ----------
  function go(screen) { S.more = false; S.quick = false; if (S.reading) { S.reading = false; T.stop(); } laserOff(); grab = null; if (coverDraft) { S.masks = coverDraft.base; coverDraft = null; } $('toast').textContent = ''; S.screen = screen; S.sel = null; calm(); touches.clear(); paint(); }
  function startLesson(p) { wipeAll(); $('toast').textContent = ''; S = { ...fresh(), ...p }; }
  function openTeach() { S.reveal = L.closed(); S.view = HOME; S.strokes = S.strokes.filter(k => k.keep); S.pen = false; S.pointer = S.covering = false; S.aid = null; S.tools = false; S.showC = false; S.phase = 'preview'; S.check = false; if (S.full) setFull(false); go('teach'); if (!hinted && S.tour < 0) { hinted = true; toast(t('laserHint')); } }
  // Eine Runde ist ein Lückentext {text, gaps, prompts} oder eine fertige Bildszene {slots, masks, prompts}
  function setRound(i) {
    const k = S.rounds[i]; S.round = i; S.promptKeys = k.prompts; S.reveal = L.closed(); S.strokes = []; S.view = HOME; S.aid = null; S.staggered = !!k.staggered;
    if (k.slots) {
      S.kind = k.kind; S.masks = k.masks;
      for (const s of PAIR) { const im = k.slots[s].image, c = I.canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); patch(s, { ...emptySlot(), ...k.slots[s], image: c }); }
    } else { S.kind = 'cloze'; S.text = k.text || S.text; S.gaps = k.gaps; patch('B', emptySlot()); buildCloze(); }
  }
  // ---------- Vollversion ----------
  // Welche Funktion ein Knopf auslöst. Was davon Geld kostet, steht allein in platform/kauf.js
  const FEATURE = { compare: 'compare', cloze: 'cloze', cover1pdf: 'pdf', pickpdf: 'pdf', sheet: 'sheet', ocr: 'ocr', phototext: 'ocr', keep: 'save', save: 'template', shuffle: 'shuffle', timer: 'timer', aids: 'aids', aid: 'aids', spot: 'aids', lens: 'aids', read: 'aids', swipe: 'aids', newphoto: 'pages' };
  function feature(b) {
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'usetool') return FEATURE[v] || '';
    if (a === 'addphoto') return FEATURE[v] || '';
    if (a === 'template') { const k = V.read(V.load()[+v]); return k && k.slots.some(s => s !== 'A') ? 'compare' : ''; }
    return a === 'read' ? '' : FEATURE[a] || ''; // „read“ öffnet hier einen Text, als Werkzeug läuft es über usetool
  }
  // Beispiele zeigen auch Arbeitsblatt und Texterkennung kostenlos
  const locked = f => shop.active && shop.PRO.includes(f) && !shop.owned && !S.trial && !(S.demo && ['sheet', 'ocr'].includes(f));
  // Eigenes Material: Aus einem Beispiel oder einer gespeicherten Stunde wird eine neue
  function own() { if (S.demo || S.loaded) { S.demo = S.loaded = false; S.began = false; } }
  function countTrial() { if (shop.active && S.trial && !S.counted && !shop.owned) { S.counted = true; shop.useTrial(); } }
  function markPro() { document.querySelectorAll('[data-a]').forEach(b => { const f = shop.active && feature(b); b.classList.toggle('pro', !!f && locked(f)); }); $('shoplink').hidden = !shop.active; }
  /* after: was nach Kauf oder Probestunde weitergeht. Während der Stunde wird nie etwas angeboten,
     nach einer Unterbrechung nur die Probestunde. Gekauft wird in der Vorbereitung. */
  let after = null, wanted = '', note = '', busy = false, priceState = '';
  function offer(f, run) {
    if ($('tooldlg').open) $('tooldlg').close();
    if (S.phase === 'live' && S.screen === 'teach') { S.more = false; paint(); return toast(t('proLater')); }
    wanted = f; note = ''; after = run && (trial => { if (trial) S.trial = true; run(); if (trial) S.trial = true; paint(); }); // davor fürs Zählen, danach für eine neu begonnene Stunde
    paintShop(); $('prodlg').showModal(); $('prodlg').scrollTop = 0; if (!shop.owned && !S.began) askPrice();
  }
  function paintShop() {
    const own = shop.owned, sale = !own && !S.began, left = shop.left, trial = !own && !!after && left > 0;
    $('prolead').textContent = own ? t('proOwned') : wanted ? t('proNeed', { f: t('pro_' + wanted) }) : t('proLead');
    $('prolist').hidden = own; $('prolist').innerHTML = shop.PRO.map(k => `<li>${t('pro_' + k)}</li>`).join('');
    $('protrials').hidden = own; $('protrials').textContent = left ? t(left === 1 ? 'proLeft1' : 'proLeft', { n: left, m: shop.TRIALS }) + ' ' + t('proCount') : t('proNone');
    $('protrial').hidden = !trial;
    $('probuy').hidden = $('proterms').hidden = $('prorestore').hidden = !sale; $('proafter').hidden = own || sale;
    $('probuy').classList.toggle('primary', !trial); $('probuy').textContent = shop.price ? t('proBuy', { p: shop.price }) : t('proPrice');
    $('probuy').disabled = busy || !shop.price; $('prorestore').disabled = busy; $('protrial').disabled = busy;
    $('proprice').hidden = !sale || priceState !== 'failed'; if (priceState === 'failed') $('probuy').hidden = true;
    $('pronote').textContent = note && !own ? t(note) : ''; $('prodone').hidden = !own; $('proclose').hidden = own; $('proclose').textContent = t(sale || trial ? 'proNo' : 'close');
  }
  async function askPrice() {
    if (shop.price) { priceState = ''; return paintShop(); }
    priceState = 'loading'; note = ''; paintShop();
    try { await shop.load(); priceState = ''; } catch (e) { priceState = 'failed'; note = e.message === 'offline' ? 'proOffline' : 'proStore'; }
    paintShop();
  }
  async function trade(name, say) {
    if (busy) return; busy = true; note = name === 'buy' ? '' : 'proAsking'; paintShop();
    try { const r = await shop[name](); note = say[r] || ''; } catch (e) { note = { offline: 'proOffline', unavailable: 'proStore', notallowed: 'proNotAllowed' }[e.message] || 'proFail'; }
    busy = false; paint(); paintShop();
  }
  const actions = {
    more() { S.more = !S.more; if (S.more) S.tools = false; paint(); },
    // Das jetzige Foto bleibt, bis das neue geladen ist. Danach beginnt wieder die Vorschau.
    newphoto() { S.more = false; paint(); $('adddlg').showModal(); },
    // Während der Auswahl sieht die Klasse nichts. Das neue Foto beginnt als Vorschau.
    addphoto(b) { $('adddlg').close(); if (S.phase === 'live') setPhase('paused'); S.quick = true; actions[b.dataset.v]({ dataset: { s: 'A' } }); },
    flip(b) { flip(+b.dataset.v); },
    droppage(b) {
      if (!b.dataset.sure) { b.dataset.sure = '1'; label(b, t('sure')); sureTimer = setTimeout(calm, 3000); return; }
      calm(); S.more = false; const i = S.page; stash(); const [k] = S.pages.splice(i, 1); I.wipe(k.slot.image); S.phase = 'preview';
      openPage(Math.min(i, S.pages.length - 1)); if (S.pages.length < 2) { S.pages = []; S.page = 0; paint(); }
    },
    photoedit() { actions.edit(); actions.toClean(); },
    home() { if (S.screen !== 'start') actions.end(); },
    settings() { paintSettings(); $('setdlg').showModal(); },
    read(b) { readText(b.dataset.v); },
    theme(b) { setPref('theme', b.dataset.v); paint(); },
    strong(b) { setPref('strong', b.dataset.v === '1'); paint(); },
    async wipesaved(b) {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('wipeSure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = t('wipeSaved'); } }, 4000); return; }
      b.disabled = true; let ok = true;
      try { await D.wipe(); } catch (e) { ok = false; }
      while (V.load().length) if (!V.remove(0)) { ok = false; break; }
      await refreshLessons(); S.savedId = S.savedName = ''; paint(); toast(t(ok ? 'wipeOk' : 'wipeFail'));
    },
    lang(b) {
      if (b.dataset.v === i18n.lang) return;
      setPref('lang', b.dataset.v);
      if (S.promptKeys && PAIR.every(s => S.slots[s].example)) { const m = examples.math(i18n.lang); SLOTS.forEach(s => patch(s, { image: m.slots[s].image })); }
      // Unveränderte Beispielszene in der neuen Sprache zeichnen. Lückentexte bleiben, wie sie sind.
      if (S.scene && S.kind === 'compare') { const k = examples[S.scene](i18n.lang); if (S.rounds) S.rounds = k; const n = k[S.round]; PAIR.forEach(s => patch(s, { image: n.slots[s].image })); }
      calm(); paint();
    },
    output() { outInfo.reason = ''; paintOut(); $('outdlg').showModal(); },
    outtry() { O.connect(); }, outoff() { O.close(); if ($('outdlg').open) paintOut(); },
    outcode(b) { O.confirm(+b.dataset.v); },
    closedlg(b) { b.closest('dialog').close(); },
    compare() { startLesson({ screen: 'clean' }); paint(); },
    math() {
      const m = examples.math(i18n.lang), slots = {};
      for (const s of SLOTS) slots[s] = { ...emptySlot(), ...m.slots[s], example: true };
      startLesson({ demo: true, slots, third: true, masks: m.masks, promptKeys: m.promptKeys }); openTeach();
    },
    // Der normale Start: gleich die Foto- oder PDF-Auswahl öffnen. Wer abbricht, findet beide Wege auf der nächsten Seite.
    cover1() { startLesson({ screen: 'clean', kind: 'cover' }); paint(); S.quick = true; actions.pick({ dataset: { s: 'A' } }); },
    cover1cam() { startLesson({ screen: 'clean', kind: 'cover' }); paint(); S.quick = true; actions.shoot({ dataset: { s: 'A' } }); },
    cover1pdf() { startLesson({ screen: 'clean', kind: 'cover' }); paint(); S.quick = true; actions.pickpdf({ dataset: { s: 'A' } }); },
    // Auch aus der Hilfe heraus, dort nur auf der Startseite
    exstart() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); ideas = true; paint(); $('exbox').scrollIntoView({ block: 'start' }); $('exlist').querySelector('button').focus({ preventScroll: true }); },
    sample(b) {
      const { image, strokes, ...k } = examples.samples[b.dataset.v](i18n.lang === 'de'); startLesson({ ...k, demo: true, text: k.text || '' });
      if (k.kind === 'cloze') buildCloze(); else { patch('A', { ...emptySlot(), image }); S.masks = k.masks; S.strokes = strokes || []; }
      openTeach();
    },
    moreways() { ways = true; paint(); $('ways').querySelector('button').focus(); },
    tools(b) {
      setPref('tools', b.dataset.v === '1' ? 'few' : 'all');
      if (simple()) { S.aid = null; S.tools = false; if (S.tool === 'warp') S.tool = 'crop'; } 
      paint();
    },
    toolbox() { setPref('tools', 'all'); S.more = false; paint(); paintToolbox(); $('tooldlg').showModal(); $('tooldlg').scrollTop = 0; },
    usetool(b) {
      const v = b.dataset.v, k = TOOLBOX.find(q => q[1] === v); if (toolState(k) !== '') return;
      $('tooldlg').close();
      if (k[0] === 'any') return actions[v]();
      if (k[0] === 'class') {
        if (S.screen === 'clean') actions.direct(); else if (S.screen === 'mask') actions.toTeach();
        if (S.phase === 'paused') setPhase('preview');
        if (v === 'shuffle' || v === 'timer') return actions[v]();
        if (['covering', 'pen', 'pointer'].includes(v)) { if (!S[v]) actions[v](); return; }
        S.tools = true; if (!S.aid || S.aid.kind !== v) actions.aid(b); else paint();
        return;
      }
      if (S.screen === 'teach') actions.edit();
      if (k[0] === 'mask') { if (S.screen === 'clean') actions.toMask(); actions[v](); return; }
      if (S.screen === 'mask') actions.toClean();
      if (v !== 'tone') { S.tool = v; return paint(); }
      const s = S.slots[S.side].image ? S.side : SLOTS.find(q => S.slots[q].image); S.side = s; if (!S.slots[s].raw) actions.tone({ dataset: { s } }); else paint();
    },
    quicklang() { actions.lang({ dataset: { v: i18n.lang === 'de' ? 'en' : 'de' } }); },
    // Mit Auswahl ändert die Farbe diese Abdeckung, sonst gilt sie für alle neuen
    tape(b) {
      const v = b.dataset.v;
      if (S.masks.some(m => m.id === S.sel)) { if (S.screen === 'mask') remember(); S.masks = L.setColor(S.masks, S.sel, v); }
      else { setPref('tape', v); if (S.masks.length) toast(t('tapeNew')); }
      paint();
    },
    coverback() { S.masks = S.removed.before; S.removed = null; paint(); },
    coverdel() { const before = S.masks; S.masks = L.removeMask(S.masks, S.sel); S.sel = null; keepUndo(before); paint(); },
    shuffle() { if (L.stepNumbers(S.masks).length < 2) return; const back = L.mixed(S.masks); S.masks = back ? L.stepsBack(S.masks) : L.mix(S.masks, Math.random); S.more = false; toast(t(back ? 'shuffleOff' : 'shuffleOn')); paint(); },
    timer() { S.more = false; paint(); $('timerdlg').showModal(); },
    timerset(b) {
      try { gong = gong || new (window.AudioContext || window.webkitAudioContext)(); gong.resume(); } catch (e) { gong = null; } // Ton geht nur nach einem Fingertipp auf
      $('timerdlg').close(); setTimer({ end: Date.now() + b.dataset.v * 60000 });
    },
    timermore() { const left = timeLeft() + 60000; setTimer(S.timer.left > 0 ? { left } : { end: Date.now() + left }); },
    timerhold() { setTimer(S.timer.left !== undefined ? { end: Date.now() + S.timer.left } : { left: timeLeft() }); },
    timeroff() { $('timerdlg').close(); setTimer(null); },
    timersound() { setPref('gong', prefs.gong === false); paint(); },
    tour() {
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      shape = 'rect'; const m = examples.math(i18n.lang); startLesson({ demo: true, kind: 'cover', tour: 0, slots: { A: { ...emptySlot(), ...m.slots.A, titleKey: '', example: true }, B: emptySlot(), C: emptySlot() } }); openTeach();
    },
    // Wer unterwegs ein eigenes Foto dazugenommen hat, behält die Stunde
    tourend() { setPref('tour', 'done'); S.tour = -1; if (S.pages.length) paint(); else actions.discard(); },
    demo() {
      const m = examples.math(i18n.lang); startLesson({ demo: true, kind: 'cover', slots: { A: { ...emptySlot(), ...m.slots.A, titleKey: '', example: true }, B: emptySlot(), C: emptySlot() } });
      S.masks = m.masks.filter(k => k.slot === 'A'); openTeach();
    },
    direct() { if (!S.slots.A.image) return toast(t('needPhoto')); bakeAll(); S.hand = false; openTeach(); },
    cloze() { startLesson({ screen: 'text', kind: 'cloze' }); $('text').value = ''; paint(); $('text').focus(); },
    german() { startLesson({ demo: true, kind: 'cloze', text: examples.german.text, rounds: examples.german.rounds }); setRound(0); openTeach(); },
    round(b) { setRound(+b.dataset.v); paint(); },
    scene(b) { const rounds = examples[b.dataset.v](i18n.lang); startLesson({ demo: true, rounds, scene: b.dataset.v }); setRound(0); if (rounds.length < 2) S.rounds = null; openTeach(); },
    togaps() { go('gaps'); }, totext() { go('text'); },
    clozeteach() { if (!S.rounds) { S.promptKeys = null; buildCloze(); } openTeach(); },
    template(b) { const k = V.read(V.load()[+b.dataset.v]); if (k) { startLesson({ screen: 'clean', kind: k.slots.some(s => s !== 'A') ? 'compare' : 'cover', third: k.slots.includes('C'), template: k }); paint(); toast(t('templateUse')); } },
    templateoff(b) { V.remove(+b.dataset.v); paint(); },
    save() { toast(t(V.save(V.make(S.masks, S.staggered)) ? 'saved' : 'saveFailed')); },
    keep() {
      if (S.screen === 'teach') setPhase('paused');
      if ($('enddlg').open) $('enddlg').close();
      $('keepname').value = S.savedName || t('keepDefault', { d: new Date().toLocaleString(i18n.lang, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) });
      $('keepnote').textContent = S.rounds && S.rounds.length > 1 ? t('keepRound') : ''; $('keepsave').disabled = false; $('keepdlg').showModal(); $('keepname').select();
    },
    async keepsave() {
      stash(); const lesson = S, name = $('keepname').value.trim() || t('keepTitle');
      if (S.kind === 'cloze' && S.screen === 'gaps') buildCloze();
      $('keepsave').disabled = true;
      try {
        lesson.savedId = await D.save(lesson, name); lesson.savedName = name; if (S === lesson) countTrial();
        $('keepdlg').close(); toast(t('keepOk')); refreshLessons();
      } catch (e) { $('keepnote').textContent = t(e.name === 'SecurityError' || !window.indexedDB ? 'keepNone' : 'keepFail'); $('keepsave').disabled = false; }
    },
    async lesson(b) {
      const before = S; let l;
      try { l = await D.load(b.dataset.v); } catch (e) { return toast(t('keepOpenFail')); }
      if (S !== before) return;
      startLesson({ kind: l.kind, third: !!l.images.C, text: l.text, gaps: l.gaps, question: l.question, promptKeys: Array.isArray(l.promptKeys) ? l.promptKeys.filter(k => i18n.table.de[k]) : null, staggered: !!l.staggered, bank: !!l.bank, savedId: l.id, savedName: l.name });
      if (S.promptKeys && !S.promptKeys.length) S.promptKeys = null;
      if (l.kind === 'cloze') buildCloze();
      else for (const k of Object.keys(l.images)) patch(k, { image: l.images[k], titleKey: l.slots[k].titleKey });
      const masks = list => list.reduce((all, m) => { const k = L.addMask(all, m.slot, m.rect, m); return k.masks.map(q => q.id === k.id ? { ...q, step: m.step } : q); }, []);
      if (l.kind !== 'cloze') S.masks = masks(l.masks);
      S.strokes = l.marks || [];
      for (const k of l.more || []) { addPage(k.image); Object.assign(S.pages[S.pages.length - 1], { masks: masks(k.masks), strokes: k.marks || [], question: k.question }); }
      S.loaded = true;
      openTeach(); // immer verdeckt und noch nicht freigegeben
    },
    async lessonoff(b) {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('sure'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = t('remove'); } }, 3000); return; }
      try { await D.remove(b.dataset.v); } catch (e) { toast(t('keepFail')); } refreshLessons();
    },
    side(b) { S.side = b.dataset.v; S.sel = null; paint(); },
    full(b) { if (b.dataset.s) S.side = b.dataset.s; setFull(!S.full); },
    zoomed(b) { editors[b.dataset.s].zoom(+b.dataset.f); if (editors[b.dataset.s].scale <= 1.001) S.hand = false; paint(); },
    hand() { S.hand = !S.hand; paint(); },
    replace(b) { const s = b.dataset.s; remember(); patch(s, emptySlot()); S.masks = L.compact(S.masks.filter(m => m.slot !== s)); paint(); },
    pickpdf(b) { target = b.dataset.s; $('pdffile').value = ''; $('pdffile').click(); },
    page(b) {
      const n = +b.dataset.v; if (room() === 1) return takePages([n]);
      chosen = chosen.includes(n) ? chosen.filter(k => k !== n) : [...chosen, n].slice(-room()); markPages();
    },
    pdfuse() { takePages(chosen); }, pdfclose() { closePdf(); },
    bank() { S.bank = !S.bank; paint(); },
    sheet() { if ($('enddlg').open) $('enddlg').close(); sheetSolution = false; paintSheet(); $('sheetdlg').showModal(); },
    sheetkind(b) { sheetSolution = b.dataset.v === '1'; paintSheet(); }, sheetbank() { S.bank = !S.bank; paintSheet(); paint(); },
    async sheetsave() {
      const pdf = B.toPdf(sheetPages), name = i18n.lang === 'de' ? (sheetSolution ? 'Loesung.pdf' : 'Arbeitsblatt.pdf') : (sheetSolution ? 'Answers.pdf' : 'Worksheet.pdf');
      const lesson = S, result = await saveFile(name, pdf); if (S === lesson && !['declined', 'none'].includes(result)) countTrial(); $('sheetnote').textContent = t('s_' + result);
    },
    pen() { S.pen = !S.pen; S.pointer = S.covering = false; S.tools = false; paint(); },
    shape(b) { shape = b.dataset.v; S.sel = null; paint(); },
    inkkind(b) { ink.kind = b.dataset.v; paint(); },
    ink(b) { ink[tint()] = b.dataset.v; paint(); },
    inkclear() { S.strokes = []; paint(); },
    covering() { S.covering = !S.covering; S.pen = S.pointer = S.tools = false; paint(); if (S.covering && S.tour < 0) toast(t('coveringHint')); },
    pointer() { S.pointer = !S.pointer; S.pen = S.covering = false; paint(); if (S.pointer) toast(t('pointerHint')); },
    penundo() { S.strokes = S.strokes.slice(0, -1); paint(); },
    async photos() {
      startLesson({ screen: 'clean' }); paint();
      const lesson = S, a = await I.fromSource(examples.photos.A), b = await I.fromSource(examples.photos.B);
      if (S !== lesson) return;
      setImage('A', a); setImage('B', b); S.demo = true; S.undo = []; paint();
    },
    shoot(b) { target = b.dataset.s; $('camera').value = ''; $('camera').click(); },
    pick(b) { target = b.dataset.s; $('file').multiple = room() > 1; $('file').value = ''; $('file').click(); },
    tool(b) { if (S.tool === 'warp' && b.dataset.v !== 'warp') straighten(); S.tool = b.dataset.v; paint(); },
    tone(b) {
      const s = b.dataset.s, k = S.slots[s]; remember();
      patch(s, k.raw ? { image: k.raw, raw: null } : { image: I.contrast(k.image), raw: k.image }); paint();
    },
    third() {
      remember(); S.third = !S.third;
      if (S.third) S.side = 'C'; else { patch('C', emptySlot()); S.masks = L.compact(S.masks.filter(m => m.slot !== 'C')); if (S.side === 'C') S.side = 'A'; }
      paint();
    },
    // ---------- Texterkennung ----------
    async ocr() {
      const lesson = S, single = document.body.classList.contains('single'), list = used().filter(s => S.slots[s].image && (!single || s === S.side)); let n = 0;
      S.reading = true; S.sel = null; paint();
      try {
        for (const s of list) { const r = await T.read(S.slots[s].image); if (S !== lesson || !S.reading) return; n += r.words.length; if (r.words.length) { S.words = { ...S.words, [s]: r.words }; if (s === 'A') S.ocrText = r.text; } }
        toast(n ? t('ocrFound', { n }) : t('ocrNone'));
      } catch (e) { if (e.message === 'stopped' || S !== lesson) return; toast(t('ocrFail')); }
      S.reading = false; paint();
    },
    // Der Lückentext ist eine neue Stunde ohne Foto. Gibt es schon etwas zu verlieren, fragt die App vorher
    ocrtext() { if (S.masks.length || S.pages.length > 1) $('gapdlg').showModal(); else actions.gapsgo(); },
    gapsgo() { if ($('gapdlg').open) $('gapdlg').close(); const text = S.ocrText.slice(0, 3000), { trial, counted } = S; startLesson({ screen: 'text', kind: 'cloze', text, trial, counted }); paint(); toast(t('ocrCheck')); },
    phototext() { $('textfile').value = ''; $('textfile').click(); },
    undo() { const u = S.undo.pop(); if (u) { S.slots = u.slots; S.masks = u.masks; S.strokes = u.strokes; S.third = u.third; S.sel = null; if (!used().includes(S.side)) S.side = 'A'; paint(); } },
    rotate(b) {
      const s = b.dataset.s, k = S.slots[s]; remember();
      patch(s, { image: I.rotate(k.image), raw: k.raw && I.rotate(k.raw), quad: null, crop: L.rotateRect(k.crop), redact: k.redact.map(L.rotateRect), example: false });
      S.masks = L.rotateMasks(S.masks, s); S.strokes = L.mapMarks(S.strokes, s, (u, v) => [1 - v, u], k.image.height / k.image.width); paint();
    },
    toMask() { if (!SLOTS.some(s => S.slots[s].image)) return toast(t('needPhoto')); bakeAll(); fitTemplate(); S.hand = false; if (!S.slots[S.side].image) S.side = SLOTS.find(s => S.slots[s].image); go('mask'); },
    toClean() { S.undo = []; S.scene = ''; S.tool = 'crop'; SLOTS.forEach(s => patch(s, { example: false })); go('clean'); },
    setstep(b) { remember(); S.masks = L.setStep(S.masks, S.sel, +b.dataset.v); paint(); },
    earlier() { shift(-1); }, later() { shift(1); },
    remove() { remember(); S.masks = L.removeMask(S.masks, S.sel); S.sel = null; paint(); },
    toTeach() { if (!S.masks.length && S.kind !== 'cover') return toast(t('needMask')); S.undo = []; openTeach(); },
    edit() { S.phase = 'paused'; O.neutral(); S.pen = S.covering = false; S.rounds = null; if (S.full) setFull(false); go(S.kind === 'cloze' ? 'gaps' : 'mask'); },
    // Letzte Prüfung vor dem ersten Zeigen: ein Vergleich oder Lückentext mit eigenem Material, etwa aus einem Beispiel heraus
    pause() {
      const go = () => setPhase(S.phase === 'live' ? 'paused' : 'live');
      if (S.phase !== 'live' && !S.began && S.kind !== 'cover' && !S.demo && !S.loaded && locked(S.kind)) return offer(S.kind, go);
      go();
    },
    shop() { document.querySelectorAll('dialog[open]').forEach(d => d.close()); offer('', null); },
    protrial() { const run = after; $('prodlg').close(); if (!shop.left || !run) return; run(true); },
    prodone() { const run = after; $('prodlg').close(); if (run) run(); },
    async probuy() { await trade('buy', { cancelled: '', pending: 'proPending' }); },
    async prorestore() { await trade('restore', { cancelled: '', none: 'proNothing' }); },
    proprice() { askPrice(); },
    // Sind alle Schritte offen, geht es mit dem nächsten Foto weiter. So reicht eine Fernbedienung.
    next() { const p = L.progress(shown(), S.reveal); if (S.phase !== 'paused' && p.done === p.total && S.page < S.pages.length - 1) return flip(1); reveal(L.next(shown(), S.reveal, S.staggered)); },
    back() { if (S.phase !== 'paused' && !S.reveal.past.length && S.page) return flip(-1); reveal(L.back(S.reveal)); },
    // Im Unterricht Gezeichnetes kann die Lösung verraten und verschwindet deshalb mit. Vorbereitetes liegt unter den Abdeckungen.
    cover() { S.view = HOME; S.strokes = S.strokes.filter(k => k.keep); reveal(L.coverAll()); },
    step(b) { reveal(L.toggleStep(shown(), S.reveal, +b.dataset.v)); },
    mode(b) { S.staggered = b.dataset.v === '1'; paint(); },
    zoomout() { S.view = HOME; paint(); },
    aids() { S.tools = !S.tools; S.more = false; if (S.tools) S.pen = S.covering = false; paint(); },
    aid(b) {
      const kind = b.dataset.v, { scale, cx, cy } = S.view, w = 0.4 / scale, h = 0.2 / scale;
      if (S.aid && S.aid.kind === kind) S.aid = null;
      else if (kind === 'swipe') { S.aid = { kind, split: 0.5 }; S.view = HOME; }
      else if (kind === 'read') S.aid = { kind, y: 0, h: 0.2, keep: false };
      else S.aid = { kind, slot: SLOTS.find(s => S.slots[s].image), rect: [cx - w / 2, cy - h / 2, w, h] };
      S.pen = false; S.pointer = S.covering = false; paint(); if (S.aid) toast(t(kind + 'Hint'));
    },
    readmove(b) { const a = S.aid; if (a) S.aid = { ...a, y: L.clamp(a.y + a.h * +b.dataset.v, 0, 1 - a.h) }; paint(); },
    readkeep() { S.aid = { ...S.aid, keep: !S.aid.keep }; paint(); },
    showc() { S.showC = !S.showC; S.view = HOME; if (S.aid && S.aid.slot === 'C') S.aid = null; paint(); },
    all(b) {
      if (b.dataset.sure) { calm(); S.more = false; return reveal(L.revealAll(shown(), S.reveal)); }
      b.dataset.sure = '1'; label(b, t('revealSure')); sureTimer = setTimeout(calm, 3000);
    },
    end() {
      if (S.screen === 'teach') setPhase('paused');
      $('endtime').textContent = S.prep ? t('endTime', { s: S.prep }) : ''; $('again').hidden = S.screen !== 'teach'; $('discard').textContent = t(S.savedId || S.screen === 'start' ? 'end' : 'endDiscard');
      $('sheet3').hidden = $('keep3').hidden = !(S.screen === 'teach' || (S.screen === 'mask' && S.masks.length) || (S.screen === 'gaps' && S.gaps.length)); if (!S.masks.length) $('sheet3').hidden = true; $('enddlg').showModal();
    },
    again() { $('enddlg').close(); S.showC = false; S.aid = null; S.reveal = L.closed(); S.strokes = S.strokes.filter(k => k.keep); S.view = HOME; S.pages.forEach(k => { k.reveal = L.closed(); k.strokes = k.strokes.filter(q => q.keep); }); setPhase('paused'); },
    discard() { O.neutral(); $('enddlg').close(); wipeAll(); S = fresh(); $('text').value = ''; $('file').value = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (window.cordova) setFull(false); I.wipe(outCanvas); outCanvas.width = O.W; outCanvas.height = O.H; paint(); }
  };
  function shift(dir) { const m = S.masks.find(k => k.id === S.sel); if (m) { remember(); S.masks = L.moveStep(S.masks, m.step, dir); paint(); } }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (b.dataset.a !== 'all' && b.dataset.a !== 'droppage') calm();
    if (S.more && b.closest('#more') && !['step', 'all', 'droppage'].includes(b.dataset.a)) { S.more = false; $('more').hidden = true; }
    const need = feature(b); if (need && locked(need)) return offer(need, () => actions[b.dataset.a](b));
    actions[b.dataset.a](b);
  });
  $('demo').addEventListener('click', () => actions.demo());
  $('pdffile').addEventListener('change', e => { if (e.target.files[0]) openPdf(e.target.files[0]); });
  $('pdfdlg').addEventListener('cancel', () => setTimeout(closePdf));
  $('sheetdlg').addEventListener('close', () => { sheetPages.forEach(p => I.wipe(p.canvas)); sheetPages = []; $('sheetview').textContent = ''; });
  for (const k of ['file', 'camera']) $(k).addEventListener('change', e => addFiles(e.target.files));
  // Text aus einem Foto: Das Bild wird nach dem Lesen sofort verworfen.
  $('textfile').addEventListener('change', async e => {
    const lesson = S, f = e.target.files[0]; if (!f) return;
    S.reading = true; paint(); let img = null, text = '';
    try {
      img = await I.fromFile(f); if (window.TafelRegieDisplay && window.TafelRegieDisplay.forgetPhotos) window.TafelRegieDisplay.forgetPhotos();
      if (S === lesson && S.reading) text = (await T.read(img)).text;
      if (S !== lesson || !S.reading) return;
      if (text) { own(); const all = (S.text.trim() ? S.text.trimEnd() + '\n\n' : '') + text; S.gaps = Z.remap(S.text, all.slice(0, 3000), S.gaps); S.text = all.slice(0, 3000); S.rounds = null; toast(t('ocrCheck')); } else toast(t('ocrNone'));
    } catch (err) { if (err.message === 'stopped' || S !== lesson) return; toast(t(img ? 'ocrFail' : 'badImage')); }
    finally { I.wipe(img); $('textfile').value = ''; }
    S.reading = false; paint();
  });
  document.querySelectorAll('.question').forEach(q => q.addEventListener('input', e => { S.question = e.target.value; }));
  $('text').addEventListener('input', e => { own(); S.gaps = Z.remap(S.text, e.target.value, S.gaps); S.text = e.target.value; S.rounds = null; $('togaps').disabled = !S.text.trim(); });
  narrow.addEventListener('change', () => paint());
  // Auch Presenter-Fernbedienungen senden Bild auf/ab und Punkt.
  const keys = { ArrowRight: 'next', PageDown: 'next', ' ': 'next', ArrowLeft: 'back', PageUp: 'back', p: 'pause', P: 'pause', '.': 'pause', b: 'pause' };
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (S.screen === 'mask' && S.sel && (e.key === 'Delete' || e.key === 'Backspace') && !e.target.closest('input,textarea')) return actions.remove();
    if (S.screen === 'teach' && S.sel && (e.key === 'Delete' || e.key === 'Backspace')) return actions.coverdel();
    if (S.screen !== 'teach' || !keys[e.key] || (e.key === ' ' && e.target.closest('button'))) return;
    e.preventDefault(); actions[keys[e.key]]();
  });
  document.addEventListener('deviceready', () => {
    if (window.cordova.platformId !== 'android') return;
    document.documentElement.classList.add('hull'); // die Hülle hält schon Abstand zu den Systemleisten
    $('textfile').setAttribute('capture', 'environment'); // Cordova bietet damit Kamera und Fotoauswahl an
    // Zurück-Taste: Fenster schließen, Vollbild beenden, in der Vorbereitung einen Schritt zurück, sonst nachfragen.
    // Verlässt nie Angefangenes ohne Rückfrage. Die Startseite schließt die App erst beim zweiten Drücken.
    let last = -Infinity;
    document.addEventListener('backbutton', () => {
      const d = document.querySelector('dialog[open]');
      if (d) { d.dispatchEvent(new Event('cancel')); return d.close(); }
      if (S.more) return actions.more();
      if (S.full) return setFull(false);
      if (S.screen === 'start') {
        if (performance.now() - last < 2500) return navigator.app.exitApp();
        last = performance.now(); return toast(t('exitHint'));
      }
      if (S.screen === 'mask') return actions.toClean();
      if (S.screen === 'gaps') return actions.totext();
      if (S.screen !== 'teach' && !SLOTS.some(s => S.slots[s].image) && !$('text').value.trim()) return actions.discard();
      actions.end();
    });
  });
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('away', document.hidden);
    if (!document.hidden) return paint();
    if (O.status === 'connecting' || O.status === 'testing') O.abort();
    interrupt();
  });
  window.addEventListener('pagehide', () => O.close());
  const ro = new ResizeObserver(() => S.screen === 'start' ? drawDemo() : drawStage(true)); ro.observe(stage); ro.observe($('demo'));
  refreshLessons();
  theme.onChange(paint); shop.onChange(paint);
  paint();
  // Erst mit geladener Schrift zeichnen, sonst fehlen die Buchstabenformen auf der Leinwand.
  if (document.fonts) Promise.all([document.fonts.load('400 20px Andika'), document.fonts.load('700 20px Andika')]).then(paint, paint);
})();
