// Bündelt alle Lizenztexte aus www/vendor für die Anzeige in der App: node tools/lizenzen.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../www/vendor');
const names = { andika: 'Andika (Schrift / font)', pdfjs: 'pdf.js', tesseract: 'Tesseract, tesseract.js-core, tessdata_fast', cordova: 'Apache Cordova' };
const list = Object.keys(names).flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => /^LICENSE.*\.txt$/.test(f)).sort((a, b) => a.length - b.length || a.localeCompare(b))
  .map(f => [names[d] + (f === 'LICENSE.txt' ? '' : ': ' + f.slice(8, -4).replace(/_/g, ' ')), fs.readFileSync(path.join(root, d, f), 'utf8')]));
fs.writeFileSync(path.join(root, 'lizenzen.js'), '/* Erzeugt von tools/lizenzen.js */\nwindow.TR.licenses = ' + JSON.stringify(list) + ';\n');
console.log(list.length + ' Lizenztexte');
