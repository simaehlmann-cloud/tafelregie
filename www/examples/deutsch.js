/* Deutschszene Klasse 5/6: Satzverknüpfung in drei Runden. Eigener Inhalt. */
(function () {
  'use strict';
  const text = 'Obwohl es regnete, gingen wir zum Sportplatz. Wir blieben dort, weil das Training stattfand.';
  const at = (s, from) => { const i = text.indexOf(s, from || 0); return { from: i, to: i + s.length }; };
  window.TR.examples.german = { text, rounds: [
    { gaps: [at('Obwohl'), at('weil')], prompts: ['de1', 'de1b', 'de1c'] },
    { gaps: [at('regnete'), at('stattfand')], prompts: ['de2', 'de2', 'de2b'] },
    { gaps: [at(','), at(',', 20)], prompts: ['de3', 'de3', 'de3b'] }
  ] };
})();
