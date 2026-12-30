// Zufallsbedienung: tausende Taps, Gesten und Knöpfe. Unter jeder Abdeckung liegt Magenta, das nie sichtbar werden darf: node tests/zufall.browser.js [Startwert] [Sekunden]
const { chromium } = require('playwright'), path = require('path'), assert = require('node:assert/strict');
const url = 'file://' + path.join(__dirname, '../www/index.html'), seed0 = +process.argv[2] || 1, secs = +process.argv[3] || 40;
(async () => {
  const b = await chromium.launch(); let bad = 0, total = 0, seen = 0;
  await Promise.all([[1100, 780], [393, 780], [780, 390], [820, 1180]].map(async ([w, h], n) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'de-DE', hasTouch: true }), p = await c.newPage(), errors = [], log = []; p.on('pageerror', e => errors.push(e.stack.split('\n').slice(0, 3).join(' '))); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    let s = seed0 * 101 + n; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    await p.addInitScript(() => { if (!window.name && (window.name = 'einmal')) localStorage.setItem('einstellungen', '{"tools":"all"}'); }); await p.goto(url);
    await p.evaluate(() => {
      const T = window.TR, f = T.render.classView; window.__leak = [];
      const check = (cv, sc, o) => { const x = cv.getContext('2d'); if (!sc.masks.length || !Object.values(sc.slots).some(k => k.image && k.image.__probe)) return;
        for (const m of sc.masks) if (!T.lesson.isOpen(sc.state, m.id)) window.__closed = true;
        const same = Object.keys(sc.slots).every(k => !sc.slots[k].image || window.__masks.every(r => sc.masks.some(m => m.slot === k && r.every((v, i) => Math.abs(v - m.rect[i]) < 1e-6)))); if (sc.state.open.length || !same) return; window.__n = (window.__n || 0) + 1; const d = x.getImageData(0, 0, cv.width, cv.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 60 && d[i + 2] > 200) { window.__leak.push(JSON.stringify({ aid: sc.aid, view: sc.view, w: cv.width })); return; } };
      T.render.classView = (a, sc) => { const o = f(a, sc); check(a, sc, o); return o; };
      window.__probe = () => { const c = T.image.canvas(800, 600), x = c.getContext('2d'); x.fillStyle = '#eef'; x.fillRect(0, 0, 800, 600); x.fillStyle = '#f0f'; x.fillRect(80, 120, 400, 60); x.beginPath(); x.ellipse(352, 405.6, 152, 43, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(555, 102); x.lineTo(725, 102); x.lineTo(640, 230); x.fill(); return c.toDataURL('image/jpeg', 0.95); };
      const load = T.store.load; window.__masks = [[0.09, 0.19, 0.52, 0.12], [0.24, 0.59, 0.4, 0.17], [0.65, 0.15, 0.3, 0.3]]; const forms = [{}, { shape: 'round' }, { shape: 'free', pts: [[0, 0], [1, 0], [0.5, 1]] }];
      T.store.load = async id => { if (id !== 'probe') return load(id); const im = async () => { const c = await T.image.fromSource(window.__probe()); c.__probe = true; return c; }; const images = { A: await im(), B: await im(), C: await im() }; return { id: '', name: '', kind: 'compare', text: '', gaps: [], question: null, promptKeys: null, staggered: false, bank: false, images, slots: { A: {}, B: {}, C: {} }, masks: ['A', 'B', 'C'].flatMap(slot => window.__masks.map((rect, i) => ({ slot, rect, ...forms[i], step: i + 1 }))) }; };
      // Abwechselnd Vergleich und einzelnes Foto, dort lassen sich in der Stunde weitere Abdeckungen aufziehen
      const three = T.store.load; let turn = 0;
      T.store.load = async id => { const l = await three(id); if (id === 'probe' && turn++ % 2) { l.kind = 'cover'; l.images = { A: l.images.A }; l.slots = { A: {} }; l.masks = l.masks.filter(m => m.slot === 'A'); l.more = [1, 2].map(() => ({ image: null, masks: l.masks, question: null })); for (const k of l.more) { k.image = await window.TR.image.fromSource(window.__probe()); k.image.__probe = true; } } return l; };
    });
    const probe = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const k = document.createElement('button'); k.dataset.a = 'lesson'; k.dataset.v = 'probe'; document.body.append(k); k.click(); k.remove(); });
    const end = Date.now() + secs * 1000; await probe(); let i = 0;
    while (Date.now() < end && !errors.length) {
      i++; const r = rnd();
      if (i % 70 === 0) { log.push('probe'); await probe(); await p.waitForTimeout(60); }
      else if (r < 0.55) { const k = await p.evaluate(q => { const root = [...document.querySelectorAll('dialog[open]')].pop() || document, skip = ['output', 'outtry', 'pick', 'shoot', 'addphoto', 'cover1', 'cover1cam', 'cover1pdf', 'pickpdf', 'phototext', 'sheetsave', 'ocr'], l = [...root.querySelectorAll('button[data-a]')].filter(x => x.offsetParent && !x.disabled && !skip.includes(x.dataset.a) && x.dataset.v !== 'ocr'); if (!l.length) return ''; const x = l[Math.floor(q * l.length)]; const d = x.dataset, name = `${d.a}:${d.v || d.s || ''}`; x.click(); return name; }, rnd()); log.push(k); }
      else if (r < 0.62) { const k = ['ArrowRight', 'ArrowLeft', 'p', 'Delete', 'Escape', 'PageDown'][Math.floor(rnd() * 6)]; log.push(k); await p.keyboard.press(k); }
      else { const box = await p.evaluate(q => { if (document.querySelector('dialog[open]')) return null; const l = [...document.querySelectorAll('#stage,#panels canvas,#words')].filter(x => x.offsetParent); if (!l.length) return null; const x = l[Math.floor(q * l.length)].getBoundingClientRect(); return [x.left, x.top, x.width, x.height]; }, rnd()); if (!box) { await p.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); }); continue; }
        const q = () => [box[0] + rnd() * box[2], box[1] + rnd() * box[3]]; const a = q(), z = q(), kind = rnd(); log.push(`Geste ${kind.toFixed(2)} ${a.map(Math.round)} ${z.map(Math.round)}`);
        await p.mouse.move(...a); if (kind < 0.15) await p.mouse.wheel(0, rnd() * 800 - 400); else { await p.mouse.down(); if (kind < 0.25) await p.waitForTimeout(430); if (kind > 0.45) await p.mouse.move(...z, { steps: 4 }); if (kind > 0.95) await p.keyboard.press('p'); await p.mouse.up(); } }
      if (i % 25 === 0) { const l = await p.evaluate(() => { const wide = document.documentElement.scrollWidth > innerWidth + 1; return [window.__leak[0], wide && 'Seite zu breit ' + document.body.dataset.screen]; }); if (l[0]) errors.push('Verdecktes sichtbar ' + l[0]); if (l[1]) errors.push(l[1]); }
    }
    total += i; seen += await p.evaluate(() => window.__n || 0); if (errors.length) { bad++; console.log(`FEHLER ${w}x${h} nach ${i}: ${errors[0]}\n   zuletzt: ${log.slice(-14).join(' | ')}`); await p.screenshot({ path: `/tmp/zufall-${w}.png` }).catch(() => {}); } await c.close();
  }));
  await b.close(); console.log(`${bad ? 'FEHLER' : 'ok  '} Zufallsbedienung, Startwert ${seed0}: ${total} Schritte, ${seen} Bilder ohne sichtbare Lösung`); process.exit(bad ? 1 : 0);
})();
