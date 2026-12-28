// Erzeugt die beiden erfundenen Heftfotos (www/examples/heftfotos.js).
// Aufruf: node tools/heftfotos.js <kalam.woff2> <patrick-hand.woff2>
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [f1, f2] = process.argv.slice(2).map(f => fs.readFileSync(f).toString('base64'));
const page = (font, size, rot, grid, name, lines, w, h, ink, light) => `<style>
@font-face{font-family:H;src:url(data:font/woff2;base64,${font})}
body{margin:0;width:${w}px;height:${h}px;background:linear-gradient(120deg,#8a6242,#6d4a30);overflow:hidden;position:relative}
.p{position:absolute;inset:60px 70px;transform:rotate(${rot}deg);background-color:#fbfaf4;box-shadow:0 14px 40px #0008;
background-image:${grid};font:${size}px H;color:${ink};box-sizing:border-box;padding:40px 60px}
.p div{line-height:1.9;white-space:pre}.n{font-size:.62em;text-align:right}
.s{position:absolute;inset:0;background:${light}}
</style><div class=p><div class=n>${name}</div>${lines.map(l => `<div>${l}</div>`).join('')}</div><div class=s></div>`;
(async () => {
  const b = await chromium.launch(), out = {};
  const grid = 'linear-gradient(#a9c4de 1.5px,transparent 1.5px),linear-gradient(90deg,#a9c4de 1.5px,transparent 1.5px);background-size:38px 38px';
  const ruled = 'linear-gradient(transparent 94px,#a9c4de 94px,#a9c4de 96px,transparent 96px);background-size:100% 96px';
  for (const [k, w, h, html] of [
    ['A', 1200, 900, page(f1, 62, -1.6, grid, 'Mia Muster 7b', ['3(x – 2) = 15', '3x – 6 = 15', '3x = 21', 'x = 7'], 1200, 900, '#1d2f86', 'linear-gradient(100deg,#fff2,#0003)')],
    ['B', 950, 1200, page(f2, 84, 1.8, ruled, 'Jona Beispiel', ['3(x – 2) = 15', 'x – 2 = 5', 'x = 7', '', '3·(7 – 2) = 15'], 950, 1200, '#2b2b33', 'linear-gradient(200deg,#fff2,#0004)')]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.evaluate(() => document.fonts.ready);
    out[k] = 'data:image/jpeg;base64,' + (await p.screenshot({ type: 'jpeg', quality: 72 })).toString('base64');
  }
  await b.close();
  fs.writeFileSync(path.join(__dirname, '../www/examples/heftfotos.js'),
    `/* Zwei erfundene Heftfotos zum Üben. Namen und Handschriften sind fiktiv. Erzeugt mit tools/heftfotos.js */\nwindow.TR.examples.photos = ${JSON.stringify(out, null, 1)};\n`);
})();
