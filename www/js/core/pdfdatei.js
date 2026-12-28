/* Schreibt ein neues PDF, das nur aus Seitenbildern besteht: keine Textebene, keine Metadaten, keine Anhänge.
   pages: [{ jpeg: Uint8Array, w, h, landscape }] */
(function (root) {
  'use strict';
  function makePdf(pages) {
    const enc = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255), parts = [], offs = []; let len = 0;
    const put = d => { const b = typeof d === 'string' ? enc(d) : d; parts.push(b); len += b.length; };
    const obj = (n, ...body) => { offs[n] = len; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    pages.forEach((p, i) => {
      const n = 3 + i * 3, [W, H] = p.landscape ? [842, 595] : [595, 842], draw = `q ${W} 0 0 ${H} 0 0 cm /B Do Q`;
      obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</B ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
      obj(n + 1, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>\nstream\n`, p.jpeg, '\nendstream');
      obj(n + 2, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
    });
    const start = len, count = 3 + pages.length * 3;
    put(`xref\n0 ${count}\n0000000000 65535 f \n` + Array.from({ length: count - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`);
    const out = new Uint8Array(len); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  root.TR = root.TR || {}; root.TR.makePdf = makePdf;
  if (typeof module !== 'undefined') module.exports = makePdf;
})(typeof window !== 'undefined' ? window : globalThis);
