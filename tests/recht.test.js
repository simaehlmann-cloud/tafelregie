// Rechtstexte vollständig, beide Sprachen gleich aufgebaut, Version passt zur App
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), window = { TR: {} };
for (const f of ['www/js/core/rechtliches.js', 'www/vendor/lizenzen.js']) vm.runInNewContext(read(f), { window });
const { legal, licenses } = window.TR;
test('Version stimmt überall', () => { assert.ok(read('config.xml').includes(`version="${legal.VERSION}"`)); assert.equal(JSON.parse(read('package.json')).version, legal.VERSION); });
test('Texte in beiden Sprachen', () => {
  for (const k of ['imprint', 'privacy', 'help']) { const [de, en] = [legal[k].de, legal[k].en.filter(s => s[0])]; assert.equal(de.length, en.length, k); de.forEach((s, i) => assert.equal(s[1].length, en[i][1].length, `${k}: ${s[0]}`)); }
});
test('Lizenzen vollständig', () => { const count = ['andika', 'pdfjs', 'tesseract', 'cordova'].reduce((n, d) => n + fs.readdirSync(path.join(root, 'www/vendor', d)).filter(f => /^LICENSE/.test(f)).length, 0); assert.equal(licenses.length, count); for (const l of licenses) assert.ok(l[1].length > 200, l[0]); });
