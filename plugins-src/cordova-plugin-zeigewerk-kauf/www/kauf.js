/* Brücke zu StoreKit. Stand: { state: 'owned' | 'revoked' | 'none', env: 'Production' | 'Sandbox' | 'Xcode' | '' } */
var exec = require('cordova/exec'), NAME = 'ZeigewerkKauf', none = function () {};
module.exports = {
  // ok(Stand) sofort und bei jeder späteren Änderung, etwa nach einer Genehmigung oder Erstattung
  watch: function (ok, error) { exec(ok, error || none, NAME, 'watch', []); },
  // ok(Preis als Text), Fehler: 'offline' | 'unavailable'
  price: function (ok, error) { exec(ok, error, NAME, 'price', []); },
  // ok({ result: 'owned' | 'cancelled' | 'pending', … Stand }), Fehler: 'offline' | 'unavailable' | 'notallowed' | 'failed'
  buy: function (ok, error) { exec(ok, error, NAME, 'buy', []); },
  // ok({ result: 'owned' | 'none' | 'cancelled', … Stand }), Fehler wie oben
  restore: function (ok, error) { exec(ok, error, NAME, 'restore', []); }
};
