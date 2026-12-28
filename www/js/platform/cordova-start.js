/* cordova.js gibt es nur in der gebauten App (app://localhost auf iOS, https://localhost auf Android). */
if (location.protocol === 'app:' || (location.protocol === 'https:' && location.host === 'localhost')) {
  document.write('<script src="cordova.js"><\/script>');
}
