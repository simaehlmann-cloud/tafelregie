/* Der lokale Speicher bleibt beim Laden unberührt: Ein so früher Zugriff liefert im Test beim Neuladen manchmal einen leeren Stand.
   Nur für Prüfungen und Store-Bilder: spielt im Browser die iOS-Hülle und den App Store nach. Gehört nie in die App.
   Mit page.addInitScript({ path }) vor dem Laden einbinden. Verhalten steuern: window.__store = { … } */
(function () {
  if (window.top !== window) return;
  var saved = {}; try { saved = JSON.parse(sessionStorage.getItem('__store')) || {}; } catch (e) { /* leer */ }
  var s = window.__store = Object.assign({ price: '1,99 €', buy: 'owned', restore: 'none', state: 'none', env: 'Sandbox', mute: false, calls: [] }, saved);
  var keep = function () { sessionStorage.setItem('__store', JSON.stringify({ state: s.state, env: s.env, mute: s.mute })); }, stand = function (r) { return { result: r, state: s.state, env: s.state === 'none' ? '' : s.env }; };
  var watcher = null, later = function (f) { setTimeout(f, 10); };
  s.set = function (state, env) { s.state = state; if (env) s.env = env; keep(); if (watcher) watcher(stand()); };
  var trade = function (name) { return function (ok, no) { s.calls.push(name); later(function () { var r = s[name]; if (r[0] === '!') return no(r.slice(1)); if (r === 'owned') { s.state = 'owned'; keep(); } ok(stand(r)); }); }; };
  window.cordova = { platformId: 'ios' };
  window.TafelRegieDisplay = { laser: function () {}, connect: function () {}, frame: function () {}, neutral: function () {}, close: function () {}, forgetPhotos: function () {}, key: function (reset, ok) {
    var k = !reset && localStorage.getItem('__key'); if (k) return ok('ok:' + k); k = btoa(String.fromCharCode.apply(null, crypto.getRandomValues(new Uint8Array(32)))); localStorage.setItem('__key', k); ok('new:' + k); } };
  window.ZeigewerkKauf = { watch: function (ok) { s.calls.push('watch'); watcher = ok; if (!s.mute) later(function () { ok(stand()); }); }, price: function (ok, no) { s.calls.push('price'); later(function () { s.price[0] === '!' ? no(s.price.slice(1)) : ok(s.price); }); }, buy: trade('buy'), restore: trade('restore') };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { document.dispatchEvent(new Event('deviceready')); }); });
})();
