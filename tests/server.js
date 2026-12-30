/* Liefert www/ über http an die Bedienprüfungen. Über file:// verliert Chromium beim Neuladen manchmal den lokalen Speicher,
   nachgewiesen auch an einer leeren Seite ohne App. In der App gibt es kein file://. */
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../www');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain' };
const s = http.createServer((q, r) => {
  const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.statusCode = q.url === '/favicon.ico' ? 204 : 404; return r.end(); }
  r.setHeader('content-type', type[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
}).listen(0); s.unref(); // ohne Adresse steht der Port sofort fest
module.exports = `http://127.0.0.1:${s.address().port}/index.html`;
