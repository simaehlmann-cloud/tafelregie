/* Eine Bildfläche der Vorbereitung. Ein Finger zeichnet, verschiebt oder zieht an Ecken. Zwei Finger zoomen. */
(function () {
  'use strict';
  const C = window.TR.theme.now;
  const L = window.TR.lesson, EDGE = 16, GRAB = 26;
  /* api: get() → {image, crop, redact, masks, sel, tool}, commit(art, daten), select(id), tooSmall() */
  function editor(cv, slot, api) {
    let drag = null, box = [0, 0, 1, 1], pid = null, view = { scale: 1, cx: 0.5, cy: 0.5 }, seen = null, frame = [0, 0, 1, 1], pinch = 0;
    const fingers = new Map(), place = () => ({ image: box, frame });
    const css = () => cv.getBoundingClientRect();
    function layout() {
      const r = css(), d = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const { image } = api.get(); if (!image) return d;
      if (image !== seen) { seen = image; view = { scale: 1, cx: 0.5, cy: 0.5 }; }
      const k = Math.min((r.width - 2 * EDGE) / image.width, (r.height - 2 * EDGE) / image.height);
      const iw = image.width * k * view.scale, ih = image.height * k * view.scale;
      frame = [EDGE, EDGE, r.width - 2 * EDGE, r.height - 2 * EDGE];
      view = L.tight(view, { image: [0, 0, iw, ih], frame });
      box = [L.along(iw, frame[2], EDGE, view.cx, false), L.along(ih, frame[3], EDGE, view.cy, false), iw, ih];
      return d;
    }
    const px = r => [box[0] + r[0] * box[2], box[1] + r[1] * box[3], r[2] * box[2], r[3] * box[3]];
    const corners = r => { const [a, b, w, h] = px(r); return [[a, b], [a + w, b], [a, b + h], [a + w, b + h]]; };
    // Das Wort unter dem Finger, sonst das nächste in höchstens 10 Pixeln. Überlappen sich zwei, gewinnt das mit der näheren Mitte. Verdeckte zählen nicht.
    function wordAt(s, u, v) {
      const a = box[0] + u * box[2], b = box[1] + v * box[3]; let best = null, least = Infinity;
      for (const k of s.words || []) {
        const [x, y, w, h] = px(k.rect), dx = Math.max(x - a, 0, a - x - w), dy = Math.max(y - b, 0, b - y - h), out = Math.hypot(dx, dy); if (out > 10 || hidden(s, k)) continue;
        const d = out * 100 + Math.abs(b - y - h / 2) / h + Math.abs(a - x - w / 2) / w; if (d < least) { least = d; best = k; }
      }
      return best;
    }
    const hidden = (s, k) => s.masks.some(m => L.covers(m, k.rect[0] + k.rect[2] / 2, k.rect[1] + k.rect[3] / 2));
    function draw() {
      const d = layout(), s = api.get(), x = cv.getContext('2d');
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, cv.width, cv.height);
      if (!s.image) return;
      x.imageSmoothingQuality = 'high'; x.drawImage(s.image, ...box);
      const live = drag && drag.rect;
      if (s.tool === 'mask') {
        // Erkannte Wörter: heller Ton und Strich darunter, damit die Schrift lesbar bleibt. Schon Verdecktes bekommt keinen
        for (const k of s.words || []) {
          if (hidden(s, k)) continue;
          const [a, b, w, h] = px(k.rect); x.fillStyle = 'rgba(31,122,92,.13)'; x.fillRect(a, b, w, h); x.fillStyle = C.brand; x.fillRect(a, b + h - 1.5, w, 1.5);
        }
        for (const m of s.masks) mask(x, drag && drag.id === m.id && live ? { ...m, rect: live } : m, m.step, m.id === s.sel);
        if (live && !drag.id) mask(x, { rect: live, ...drag.form, color: s.color }, '', true);
        return;
      }
      x.fillStyle = '#000';
      s.redact.forEach(r => x.fillRect(...px(r)));
      if (live && s.tool === 'redact') x.fillRect(...px(live));
      if (s.tool === 'warp') {
        const q = (drag && drag.quad || s.quad || L.insetQuad(s.crop)).map(([u, v]) => [box[0] + u * box[2], box[1] + v * box[3]]), way = [q[0], q[1], q[3], q[2]];
        const path = () => way.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
        x.fillStyle = 'rgba(16,19,31,.6)'; x.beginPath(); x.rect(...box); path(); x.closePath(); x.fill('evenodd');
        for (const [c, lw] of [['#fff', 4], [L.goodQuad(drag && drag.quad || s.quad || L.insetQuad(s.crop)) ? C.brand : '#c4124e', 2]]) { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); path(); x.closePath(); x.stroke(); }
        q.forEach(p => dot(x, ...p)); return;
      }
      const [a, b, w, h] = px(live && s.tool === 'crop' ? live : s.crop);
      x.fillStyle = 'rgba(16,19,31,.6)';
      x.beginPath(); x.rect(...box); x.rect(a, b, w, h); x.fill('evenodd');
      if (s.tool === 'crop') {
        x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(a, b, w, h);
        x.strokeStyle = C.brand; x.lineWidth = 2; x.strokeRect(a, b, w, h);
        for (const [cx, cy] of [[a, b], [a + w, b], [a, b + h], [a + w, b + h]]) dot(x, cx, cy);
      }
    }
    function dot(x, a, b, size) {
      x.beginPath(); x.arc(a, b, size || 9, 0, 7); x.fillStyle = C.brand; x.fill(); x.lineWidth = size < 7 ? 1.5 : 3; x.strokeStyle = '#fff'; x.stroke();
    }
    function mask(x, m, n, on) {
      const r = m.rect, k = L.anchor(m), h = k.h * box[3];
      window.TR.render.trace(x, m, box, 0);
      const [fill, edge] = window.TR.theme.tape(m.color); x.globalAlpha = 0.72; x.fillStyle = fill; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = on ? C.brand : edge; x.lineWidth = on ? 3 : 1.5; x.stroke();
      x.fillStyle = C.text; x.font = `700 ${Math.max(8, Math.min(26, h * 0.7))}px Andika, sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, box[0] + k.x * box[2], box[1] + k.y * box[3] + 1);
      if (on && n) corners(r).forEach(c => dot(x, ...c, Math.min(9, Math.max(4, r[3] * box[3] * 0.3))));
    }
    const at = e => { const r = css(); return [(e.clientX - r.left - box[0]) / box[2], (e.clientY - r.top - box[1]) / box[3], e.clientX - r.left, e.clientY - r.top]; };
    const opposite = (r, i) => [i % 2 ? r[0] : r[0] + r[2], i > 1 ? r[1] : r[1] + r[3]];
    function hitCorner(r, e) {
      const [, , mx, my] = at(e);
      let best = -1, dist = GRAB;
      corners(r).forEach(([a, b], i) => { const d = Math.hypot(a - mx, b - my); if (d < dist) { dist = d; best = i; } });
      return best;
    }
    cv.addEventListener('pointerdown', e => {
      const s = api.get();
      if (!s.image || (e.pointerType === 'mouse' && e.button)) return;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* Zeiger schon weg */ }
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      // Zweiter Finger: angefangene Fläche verwerfen, ab jetzt nur zoomen und verschieben
      if (fingers.size > 1) { drag = null; pid = null; pinch = 0; draw(); return; }
      pid = e.pointerId;
      if (s.hand) { drag = { hand: true }; return; }
      const [u, v] = at(e);
      drag = { u, v, tap: [u, v], x: e.clientX, y: e.clientY, moved: false };
      if (s.tool === 'warp') {
        const q = s.quad || L.insetQuad(s.crop), d = q.map(([a, b]) => Math.hypot(box[0] + a * box[2] - (e.clientX - css().left), box[1] + b * box[3] - (e.clientY - css().top))), i = d.indexOf(Math.min(...d));
        // Die nächste Ecke folgt dem Finger mit festem Abstand. So verdeckt er sie nicht.
        drag.warp = d[i] < 90 ? { i, q, du: q[i][0] - u, dv: q[i][1] - v } : null;
      } else if (s.tool === 'crop') {
        const c = hitCorner(s.crop, e);
        if (c >= 0) [drag.u, drag.v] = opposite(s.crop, c);
      } else if (s.tool === 'mask') {
        const sel = s.masks.find(m => m.id === s.sel), c = sel ? hitCorner(sel.rect, e) : -1;
        const hit = [...s.masks].reverse().find(m => L.covers(m, u, v));
        if (c >= 0) { drag.id = sel.id; [drag.u, drag.v] = opposite(sel.rect, c); }
        else if (hit) { drag.id = hit.id; drag.from = hit.rect; }
      }
    });
    cv.addEventListener('pointermove', e => {
      const old = fingers.get(e.pointerId); if (!old) return;
      const now = [e.clientX, e.clientY]; fingers.set(e.pointerId, now);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]), r = css();
        if (pinch) view = L.zoomView(view, dist / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, place());
        pinch = dist; layout();
        view = L.panView(view, (now[0] - old[0]) / 2, (now[1] - old[1]) / 2, place());
        draw(); return;
      }
      if (!drag || e.pointerId !== pid) return;
      if (drag.hand) { view = L.panView(view, now[0] - old[0], now[1] - old[1], place()); draw(); return; }
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      const [u, v] = at(e);
      if (drag.warp !== undefined) { const w = drag.warp; if (w) { drag.quad = w.q.map((p, k) => k === w.i ? [L.clamp(u + w.du, 0, 1), L.clamp(v + w.dv, 0, 1)] : p); draw(); } return; }
      const s = api.get();
      if (s.tool === 'mask' && !drag.id) {
        (drag.path = drag.path || [[drag.u, drag.v]]).push([u, v]);
        const { rect, ...form } = L.drawn(s.shape, drag.path, s.image.width / s.image.height); drag.rect = rect; drag.form = form;
      } else drag.rect = drag.from ? L.moveRect(drag.from, u - drag.u, v - drag.v) : L.rectFromPoints(drag.u, drag.v, u, v);
      draw();
    });
    function finish(e, ok) {
      if (fingers.delete(e.pointerId) && pid === null) { pinch = 0; if (!fingers.size) api.zoomed(view.scale); }
      if (e.pointerId !== pid) return;
      const d = drag; drag = null; pid = null;
      if (!d || d.hand) return;
      const s = api.get();
      if (d.warp !== undefined) { if (ok && d.quad) { if (L.goodQuad(d.quad)) api.commit(slot, 'warp', d.quad); else api.badQuad(); } draw(); return; }
      if (ok && !d.moved) { if (s.tool === 'mask') { const w = !s.masks.some(m => L.covers(m, ...d.tap)) && wordAt(s, ...d.tap); if (w) api.commit(slot, 'mask', w.rect); else api.select(d.id || null); } draw(); return; }
      if (ok && d.rect) {
        const crop = s.tool === 'crop', [, , w, h] = px(d.rect);
        if (crop ? d.rect[2] < 0.08 || d.rect[3] < 0.08 : !L.bigEnough(d.rect) || (!d.from && Math.min(w, h) < 6)) api.tooSmall();
        else api.commit(slot, d.id ? 'move' : s.tool, d.rect, d.id, d.form);
      }
      draw();
    }
    cv.addEventListener('pointerup', e => finish(e, true));
    cv.addEventListener('pointercancel', e => finish(e, false));
    function zoom(f, x, y) {
      layout(); view = L.zoomView(view, f, x === undefined ? frame[0] + frame[2] / 2 : x, y === undefined ? frame[1] + frame[3] / 2 : y, place());
      draw(); api.zoomed(view.scale);
    }
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = css(); zoom(Math.exp(-e.deltaY * 0.002), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const ro = new ResizeObserver(draw); ro.observe(cv);
    return { draw, zoom, get scale() { return view.scale; } };
  }
  window.TR.editor = editor;
})();
