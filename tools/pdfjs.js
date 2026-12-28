// Baut die lokale PDF-Anzeige: node tools/pdfjs.js <node_modules mit pdfjs-dist und esbuild>
// Ergebnis: klassische Skripte ohne Module, Worker und Nachladen, damit sie auch bei file:// und in Cordova laufen.
const fs = require('fs'), path = require('path');
const nm = path.resolve(process.argv[2]), src = path.join(nm, 'pdfjs-dist'), out = path.join(__dirname, '../www/vendor/pdfjs');
const esbuild = require(path.join(nm, 'esbuild'));
const version = JSON.parse(fs.readFileSync(path.join(src, 'package.json'))).version;
esbuild.buildSync({
  stdin: { contents: `import './legacy/build/pdf.worker.mjs'; import * as lib from './legacy/build/pdf.mjs'; globalThis.pdfjsLib = lib;`, resolveDir: src },
  bundle: true, minify: true, format: 'iife', target: ['chrome100', 'safari16'], legalComments: 'none', logLevel: 'error',
  banner: { js: `/* pdf.js ${version}, Mozilla, Apache License 2.0 (LICENSE.txt). Gebündelt mit tools/pdfjs.js */` }, outfile: path.join(out, 'pdf.js')
});
const files = {};
for (const [dir, test] of [['standard_fonts', /\.(pfb|ttf)$/], ['wasm', /^(jbig2|openjpeg|qcms_bg)\.wasm$/]])
  for (const f of fs.readdirSync(path.join(src, dir))) if (test.test(f)) files[f] = fs.readFileSync(path.join(src, dir, f)).toString('base64');
fs.writeFileSync(path.join(out, 'daten.js'), `/* Schriften und Bilddekoder für pdf.js ${version}. Lizenzen in diesem Ordner. */\nwindow.TR.pdfData = ${JSON.stringify(files, null, 0)};\n`);
fs.copyFileSync(path.join(src, 'LICENSE'), path.join(out, 'LICENSE.txt'));
for (const dir of ['standard_fonts', 'wasm']) for (const f of fs.readdirSync(path.join(src, dir))) if (/^LICENSE_(FOXIT|LIBERATION|JBIG2|OPENJPEG|PDFJS_JBIG2|PDFJS_OPENJPEG|PDFJS_QCMS|QCMS)$/.test(f)) fs.copyFileSync(path.join(src, dir, f), path.join(out, f + '.txt'));
