/* Übergibt nur fertige Bilder (JPEG, Base64) oder „neutral“ an die Zweitanzeige. */
var exec = require('cordova/exec'), NAME = 'TafelRegieDisplay', none = function () {};
module.exports = {
  // event: { state: 'connected' | 'disconnected' | 'nodisplay' }
  connect: function (event, error) { exec(event, error || none, NAME, 'connect', []); },
  frame: function (jpeg, seq) { exec(none, none, NAME, 'frame', [jpeg, seq]); },
  laser: function (x, y) { exec(none, none, NAME, 'laser', [x, y]); },
  neutral: function (seq) { exec(none, none, NAME, 'neutral', [seq]); },
  // Android: Speicherort wählen lassen und schreiben. Ergebnis über ok('ok' | 'declined' | 'none').
  save: function (name, base64, ok) { exec(ok, function () { ok('none'); }, NAME, 'save', [name, base64]); },
  // Android: Zwischendatei der Kamera löschen, sobald das Foto übernommen ist.
  forgetPhotos: function () { exec(none, none, NAME, 'forgetPhotos', []); },
  // Android: Status- und Navigationsleiste aus- oder einblenden.
  fullscreen: function (on) { exec(none, none, NAME, 'fullscreen', [on]); },
  // Schlüssel für gespeicherte Stunden. ok('ok:…' oder 'new:…', Base64), Fehler: 'lost' oder 'unavailable'.
  key: function (reset, ok, error) { exec(ok, error, NAME, 'key', [reset]); },
  close: function () { exec(none, none, NAME, 'close', []); }
};
