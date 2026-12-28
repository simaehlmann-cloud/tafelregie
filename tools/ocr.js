// Baut die lokale Texterkennung: node tools/ocr.js <Ordner mit node_modules/tesseract.js-core, deu.traineddata, eng.traineddata>
// Sprachdaten: github.com/tesseract-ocr/tessdata_fast. Alles liegt als klassisches Skript in der App, es wird nichts nachgeladen.
const fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]), core = path.join(dir, 'node_modules/tesseract.js-core'), out = path.join(__dirname, '../www/vendor/tesseract');
const version = JSON.parse(fs.readFileSync(path.join(core, 'package.json'))).version, b64 = f => fs.readFileSync(f).toString('base64');
fs.mkdirSync(out, { recursive: true });
const put = (name, key, data) => fs.writeFileSync(path.join(out, name), `/* Tesseract (tesseract.js-core ${version}, tessdata_fast), Apache License 2.0, siehe LICENSE.txt */\n(window.TR.ocrData = window.TR.ocrData || {}).${key} = ${JSON.stringify(data)};\n`);
put('kern.js', 'kern', { js: fs.readFileSync(path.join(core, 'tesseract-core-simd-lstm.js'), 'utf8'), wasm: b64(path.join(core, 'tesseract-core-simd-lstm.wasm')) });
put('deutsch.js', 'deu', b64(path.join(dir, 'deu.traineddata')));
put('englisch.js', 'eng', b64(path.join(dir, 'eng.traineddata')));
fs.copyFileSync(path.join(core, 'LICENSE'), path.join(out, 'LICENSE.txt'));
