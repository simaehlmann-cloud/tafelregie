// Support- und Rechtsseiten fürs Web aus den Texten der App: node tools/rechtsseiten.js ../simaehlmann-cloud.github.io
// Datenschutz und Impressum kommen unverändert aus www/js/core/rechtliches.js, nur der Abschnitt zur Webseite steht hier.
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const STAND = { de: 'Dezember 2026', en: 'December 2026' }, MAIL = 'smaehlmann.appdev@gmail.com';
const window = { TR: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'www/js/core/rechtliches.js'), 'utf8'), { window });
const { imprint, privacy } = window.TR.legal;
const GITHUB = 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement';
const web = {
  de: ['13. Diese Webseite', ['Diese Erklärung, das Impressum und die Supportseite stehen zusätzlich im Web, bereitgestellt über GitHub Pages, einen Dienst der GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Beim Abruf verarbeitet GitHub technisch notwendige Verbindungsdaten wie die IP-Adresse, um die Seite auszuliefern und den Dienst abzusichern. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO, das berechtigte Interesse liegt in der zuverlässigen Bereitstellung der Seiten. Die Seiten selbst setzen keine Cookies und laden nichts von anderen Anbietern. Die App ruft nichts von GitHub ab.', 'Datenschutzerklärung von GitHub: ' + GITHUB]],
  en: ['13. This website', ['This policy, the legal notice and the support page are also available on the web through GitHub Pages, a service of GitHub Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. When you open a page, GitHub processes technically necessary connection data such as the IP address in order to deliver the page and secure the service. The legal basis is Art. 6 (1) (f) GDPR; the legitimate interest is providing the pages reliably. The pages themselves set no cookies and load nothing from other providers. The app does not request anything from GitHub.', 'GitHub’s privacy statement: ' + GITHUB]]
};
const support = {
  de: { title: 'Hilfe und Support', lead: 'Fotos im Unterricht zeigen, abdecken und Schritt für Schritt aufdecken. Von Wisdompeak Apps, Simon Mählmann.',
    contact: ['Kontakt', ['Fragen, Fehler oder Wünsche? Schreib an ' + MAIL + '.', 'Bei Fehlern helfen das Gerätemodell, die Version von iOS oder iPadOS und eine kurze Beschreibung. Bitte schick keine Fotos, auf denen Namen oder Arbeiten von Schülerinnen und Schülern zu sehen sind.']],
    faqTitle: 'Häufige Fragen', faq: [
      ['Wie fange ich an?', ['Nimm auf der Startseite ein Foto auf oder wähle eines aus. Tippe auf „Abdecken“ und ziehe mit dem Finger über die Stellen, die noch niemand sehen soll. Mit „Zeigen“ gibst du das Bild frei, mit „Nächster Schritt“ deckst du auf. Zum Ausprobieren gibt es auf der Startseite fertige Beispiele.']],
      ['Was ist kostenlos, was gehört zur Vollversion?', ['Fotos zeigen, abdecken und markieren, Laserpunkt, Timer, Hilfen und alle Beispiele sind kostenlos. Zur Vollversion gehören Vergleich, eigene Lückentexte, PDF, Arbeitsblätter, Texterkennung, Speichern und Schablonen. Du kannst sie drei Probestunden lang ausprobieren und danach mit einem einmaligen In-App-Kauf freischalten, ohne Abo.']],
      ['Wie stelle ich meinen Kauf wieder her?', ['Tippe auf der Startseite auf „Vollversion“ und dann auf „Kauf wiederherstellen“. Du musst mit dem Apple-Konto angemeldet sein, mit dem du gekauft hast.']],
      ['Was sieht die Klasse am Beamer?', ['Bei einfacher Spiegelung sieht sie alles, was auf deinem Gerät zu sehen ist, auch die Fotoauswahl. Bereite die Abdeckungen dann vor, bevor du den Beamer verbindest. Mit „Beamer testen“ prüfst du, ob dein Gerät ein eigenes Bild ausgeben kann.']],
      ['Warum erkennt die App manche Wörter nicht?', ['Die Texterkennung ist für gedruckten Text gedacht. Handschrift, Formeln und sehr kleine oder schiefe Schrift erkennt sie schlecht. Diese Stellen deckst du von Hand ab.']],
      ['Wo liegen meine Stunden?', ['Nur auf deinem Gerät und nur, wenn du sie speicherst. Sie sind verschlüsselt und lassen sich nicht auf ein anderes Gerät übernehmen. Wenn du die App löschst, sind sie in der Regel verloren.']],
      ['Wie entferne ich Namen auf einem Foto?', ['Mit „Schwärzen“ verschwinden sie endgültig aus der Arbeitskopie. „Abdecken“ reicht dafür nicht, weil sich eine Abdeckung wieder öffnen lässt.']]],
    more: 'Eine ausführliche Hilfe zu allen Werkzeugen steht in der App unter „Einstellungen“.' },
  en: { title: 'Help and support', lead: 'Show photos in class, cover parts and reveal them step by step. By Wisdompeak Apps, Simon Mählmann.',
    contact: ['Contact', ['Questions, bugs or ideas? Write to ' + MAIL + '.', 'For bugs, the device model, the iOS or iPadOS version and a short description help. Please do not send photos that show students’ names or work.']],
    faqTitle: 'Frequently asked questions', faq: [
      ['How do I start?', ['Take or choose a photo on the start page. Tap “Cover” and drag your finger over the parts nobody should see yet. “Show” releases the picture and “Next step” reveals the parts. There are ready-made examples to try on the start page.']],
      ['What is free, what is in the full version?', ['Showing, covering and highlighting photos, the laser dot, timer, viewing aids and all examples are free. The full version adds comparing, your own gap texts, PDF, worksheets, text recognition, saving and templates. You can try it in three trial lessons and then unlock it with a one-time in-app purchase, no subscription.']],
      ['How do I restore my purchase?', ['Tap “Full version” on the start page and then “Restore purchase”. You need to be signed in with the Apple account you bought it with.']],
      ['What does the class see on the projector?', ['With simple mirroring it sees everything on your device, including the photo picker. In that case, prepare the covers before you connect the projector. The projector test in the app checks whether your device can show a separate picture.']],
      ['Why are some words not recognised?', ['Text recognition is meant for printed text. Handwriting, formulas and very small or slanted print are not recognised well. Cover those parts by hand.']],
      ['Where are my lessons kept?', ['Only on your device, and only if you save them. They are encrypted and cannot be moved to another device. If you delete the app, they are normally lost.']],
      ['How do I remove names from a photo?', ['“Redact” removes them from the working copy for good. “Cover” is not enough, because a cover can be opened again.']]],
    more: 'Detailed help for all tools is in the app under “Settings”.' }
};
const names = { de: { support: 'Hilfe und Support', privacy: 'Datenschutzerklärung', imprint: 'Impressum', other: 'English', stand: 'Stand' }, en: { support: 'Help and support', privacy: 'Privacy policy', imprint: 'Legal notice', other: 'Deutsch', stand: 'Last updated' } };
const file = (kind, l) => ({ support: 'index', privacy: 'datenschutz', imprint: 'impressum' })[kind] + (l === 'en' ? '-en' : '') + '.html';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = s => esc(s).split(MAIL).join(`<a href="mailto:${MAIL}">${MAIL}</a>`).split(GITHUB).join(`<a href="${GITHUB}">docs.github.com</a>`);
const block = p => Array.isArray(p) ? `<ul>\n${p.map(x => `<li>${text(x)}</li>`).join('\n')}\n</ul>` : p.includes('\n') ? `<address>${text(p).replace(/\n/g, '<br>\n')}</address>` : `<p>${text(p)}</p>`;
const section = ([h, ps], tag = 'h2') => (h ? `<${tag}>${esc(h)}</${tag}>\n` : '') + ps.map(block).join('\n');
const CSS = `:root { color-scheme:light dark; --bg:#f7f9f6; --card:#fff; --text:#15241f; --muted:#52645c; --line:#cbd6cf; --link:#1d6b52; }
@media (prefers-color-scheme: dark) { :root { --bg:#0f1f1a; --card:#19342b; --text:#eef4ef; --muted:#a9bdb3; --line:#3b5a4e; --link:#86d3b4; } }
* { box-sizing:border-box; }
body { margin:0; padding:24px 16px calc(40px + env(safe-area-inset-bottom)); background:var(--bg); color:var(--text); font-family:system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; line-height:1.6; }
main { max-width:720px; margin:0 auto; background:var(--card); border:1px solid var(--line); border-radius:16px; padding:24px; }
header { display:flex; gap:16px; align-items:center; }
header img { width:64px; height:64px; border-radius:15px; flex:none; }
header div { min-width:0; }
h1 { font-size:clamp(21px,5vw,30px); line-height:1.2; margin:0; hyphens:auto; overflow-wrap:break-word; }
h2 { font-size:20px; line-height:1.3; margin:32px 0 8px; }
h3 { font-size:17px; line-height:1.35; margin:20px 0 4px; }
p { margin:6px 0 10px; }
ul { padding-left:20px; }
li { margin:6px 0; }
address { font-style:normal; margin:6px 0 10px; }
a { color:var(--link); overflow-wrap:anywhere; }
.stand { color:var(--muted); font-size:15px; margin:4px 0 0; }
nav { margin-top:32px; padding-top:12px; border-top:1px solid var(--line); display:flex; flex-wrap:wrap; gap:4px 24px; }
nav a { padding:10px 0; }`;
function page(kind, l, sub, body) {
  const n = names[l], o = l === 'de' ? 'en' : 'de', title = `Zeigewerk: ${n[kind]}`;
  const links = ['support', 'privacy', 'imprint'].filter(k => k !== kind).map(k => `<a href="${file(k, l)}">${n[k]}</a>`);
  return `<!DOCTYPE html>
<html lang="${l}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="theme-color" content="#1d4237">
<link rel="icon" href="icon.png">
<link rel="alternate" hreflang="${o}" href="${file(kind, o)}">
<style>
${CSS}
</style>
</head>
<body>
<main>
<header><img src="icon.png" alt=""><div><h1>${title}</h1><p class="stand">${sub}</p></div></header>
${body}
<nav>${links.join(' ')} <a href="${file(kind, o)}" lang="${o}" hreflang="${o}">${n.other}</a></nav>
</main>
</body>
</html>
`;
}
function pages() {
  const out = {};
  for (const l of ['de', 'en']) {
    const s = support[l], stand = `${names[l].stand}: ${STAND[l]}`;
    out[file('support', l)] = page('support', l, esc(s.lead), [section(s.contact), `<h2>${s.faqTitle}</h2>`, ...s.faq.map(f => section(f, 'h3')), `<p>${esc(s.more)}</p>`].join('\n'));
    // Der Hinweis auf die deutsche Fassung (ohne Überschrift) bleibt am Ende
    const p = [...privacy[l]], note = p.filter(x => !x[0]);
    out[file('privacy', l)] = page('privacy', l, stand, [...p.filter(x => x[0]), web[l], ...note].map(x => section(x)).join('\n'));
    out[file('imprint', l)] = page('imprint', l, stand, imprint[l].map(x => section(x)).join('\n'));
  }
  return out;
}
module.exports = { pages };
if (require.main === module) {
  if (!process.argv[2]) { console.error('Aufruf: node tools/rechtsseiten.js <Ordner des Webseiten-Repos>'); process.exit(1); }
  const dir = path.join(process.argv[2], 'rechtliches/zeigewerk');
  fs.mkdirSync(dir, { recursive: true });
  for (const [f, html] of Object.entries(pages())) fs.writeFileSync(path.join(dir, f), html);
  fs.copyFileSync(path.join(root, 'res/ios/symbol-1024.png'), path.join(dir, 'icon.png'));
  console.log(dir);
}
