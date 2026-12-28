// Baut dist/web: Fassung zum Ausprobieren im Browser-Rahmen. Ohne Cordova-Start, ohne eigene CSP, Schrift eingebettet.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist/web');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'www'), out, { recursive: true });
const edit = (f, fn) => fs.writeFileSync(path.join(out, f), fn(fs.readFileSync(path.join(out, f), 'utf8')));
edit('index.html', s => s.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace(/<script src="js\/platform\/cordova-start.js"><\/script>\n/, ''));
edit('css/app.css', s => s.replace(/url\(\.\.\/(vendor[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'www', f)).toString('base64')})`));
fs.rmSync(path.join(out, 'js/platform/cordova-start.js'));
for (const f of fs.readdirSync(path.join(out, 'vendor/andika'))) if (f.endsWith('.woff2')) fs.rmSync(path.join(out, 'vendor/andika', f));
