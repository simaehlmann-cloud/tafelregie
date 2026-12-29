/* Impressum, Datenschutz und Hilfe, ohne Internet lesbar. Anbieterangaben wie in den übrigen Apps von Wisdompeak Apps.
   Jeder Abschnitt: [Überschrift, Absätze]. Ein Absatz als Liste wird eine Aufzählung, Zeilenumbrüche bleiben erhalten.
   Ändert sich eine Funktion, muss die Datenschutzerklärung hier mitgeändert werden. */
(function () {
  'use strict';
  const VERSION = '1.0.0', MAIL = 'smaehlmann.appdev@gmail.com';
  const owner = (inh, land) => `Wisdompeak Apps\n${inh}: Simon Mählmann\nOderstraße 13\n28844 Weyhe\n${land}`;
  const imprint = {
    de: [
      ['Angaben gemäß § 5 DDG', [owner('Inhaber', 'Deutschland')]],
      ['Kontakt', ['E-Mail: ' + MAIL]],
      ['Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV', ['Simon Mählmann, Anschrift wie oben.']],
      ['Umsatzsteuer', ['Umsatzsteuer-Identifikationsnummer gemäß § 27 a UStG: DE430437820', 'Kleinunternehmer gemäß § 19 UStG. Es wird keine Umsatzsteuer ausgewiesen und kein Vorsteuerabzug geltend gemacht.']],
      ['Verbraucherstreitbeilegung', ['Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.']],
      ['Haftung für Inhalte', ['Die Inhalte dieser App wurden mit Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität der Inhalte kann jedoch keine Gewähr übernommen werden.']],
      ['Urheberrecht', ['Die durch den Anbieter erstellten Inhalte und Werke in dieser App unterliegen dem deutschen Urheberrecht. Fotos, Texte und Arbeitsblätter der Nutzerinnen und Nutzer sind davon nicht berührt.']]
    ],
    en: [
      ['Information pursuant to § 5 DDG (German Digital Services Act)', [owner('Owner', 'Germany')]],
      ['Contact', ['Email: ' + MAIL]],
      ['Responsible for content pursuant to § 18 (2) MStV', ['Simon Mählmann, address as above.']],
      ['VAT', ['VAT identification number pursuant to § 27 a UStG: DE430437820', 'Small business pursuant to § 19 UStG (German VAT Act). No VAT is shown and no input tax is deducted.']],
      ['Consumer dispute resolution', ['We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.']],
      ['Liability for content', ['The content of this app has been created with care. However, no guarantee can be given for its accuracy, completeness or timeliness.']],
      ['Copyright', ['The content and works created by the provider in this app are subject to German copyright law. Photos, texts and worksheets created by users are not affected.']],
      ['', ['This English version is provided for convenience; the German version is legally binding.']]
    ]
  };
  const privacy = {
    de: [
      ['1. Verantwortlicher', ['Verantwortlich im Sinne von Art. 4 Nr. 7 DSGVO ist:', owner('Inhaber', 'Deutschland'), 'E-Mail: ' + MAIL, 'Ein Datenschutzbeauftragter ist nicht bestellt, da die Voraussetzungen des Art. 37 DSGVO und des § 38 BDSG nicht vorliegen.']],
      ['2. Grundsatz', ['Zeigewerk arbeitet auf Ihrem Gerät. Der Anbieter betreibt für die App keinen Server und erhält keine Fotos, Texte oder Nutzungsdaten. Es gibt keine Benutzerkonten, keine Werbung und keine Analyse- oder Trackingdienste.']],
      ['3. Während einer Stunde', ['Fotos, PDF-Seiten, Texte, Abdeckungen und Markierungen liegen im Arbeitsspeicher. Mit „Beenden“ entfernt die App sie, wenn Sie nicht vorher „Speichern“ gewählt haben. Originale in Ihrer Galerie oder Dateiablage verändert oder löscht die App nicht.',
        'Zuschneiden, Gerade ziehen, Kontrast und Texterkennung laufen auf dem Gerät. „Schwärzen“ entfernt die Bildpunkte aus der Arbeitskopie. Handschrift und Inhalt können eine Person trotzdem erkennbar machen.']],
      ['4. Was dauerhaft gespeichert wird', ['Nur auf Ihren Wunsch speichert die App auf dem Gerät:',
        ['Stunden: die bereinigten Bilder oder der Text, Abdeckungen und Reihenfolge, in der Vorschau gezeichnete Markierungen, Arbeitsauftrag, der von Ihnen vergebene Name und der Zeitpunkt', 'Schablonen: nur Flächen, ihre Form und Reihenfolge, ohne Bild und Text', 'Einstellungen: Sprache, Darstellung, Kontrast der Abdeckungen, gewählte Werkzeuge und ob die Einführung beendet ist'],
        'Stunden liegen in der Datenbank der App (IndexedDB), Schablonen und Einstellungen in ihrem lokalen Speicher (localStorage). Die App überträgt sie nicht. Gespeicherte Stunden sind einschließlich Name und Zeitpunkt verschlüsselt (AES-256-GCM). In der installierten App schützt der Schlüsselspeicher des Betriebssystems den Schlüssel, und er bleibt auf diesem Gerät. Deshalb lassen sich Stunden nicht auf ein anderes Gerät übernehmen. Läuft Zeigewerk im Browser, liegt der Schlüssel im Speicher des Browsers und schützt schwächer. Schablonen und Einstellungen sind nicht verschlüsselt. Wer Ihr entsperrtes Gerät benutzt, kann die App und gespeicherte Stunden öffnen. Eine gespeicherte Stunde enthält auch das, was abgedeckt ist. Löschen können Sie Stunden und Schablonen einzeln auf der Startseite oder zusammen in den Einstellungen. Beim Deinstallieren entfernt das Betriebssystem in der Regel die Daten der App.',
        'Auf Android ist die App so eingestellt, dass sie an der Gerätesicherung nicht teilnimmt. Sicherungen durch das Betriebssystem oder den Gerätehersteller kann der Anbieter nicht vollständig ausschließen.']],
      ['5. Daten von Schülerinnen und Schülern', ['Wenn Sie Schülerarbeiten fotografieren oder zeigen, verarbeiten Sie möglicherweise personenbezogene Daten in eigener Verantwortung. Beachten Sie die Vorgaben Ihrer Schule und die Regelungen Ihres Landes. Schwärzen Sie Namen, und verwenden Sie keine Namen in Titeln gespeicherter Stunden.']],
      ['6. Kamera, Fotos und Dateien', ['Für eine Aufnahme öffnet sich die Kamera Ihres Geräts, für vorhandene Bilder und PDFs die Auswahl des Betriebssystems. Die App erhält nur, was Sie dort aufnehmen oder auswählen. Auf Android löscht die App die Zwischendatei der Aufnahme nach der Übernahme und beim nächsten Start.',
        'Auf Mikrofon, Kontakte und Standort greift die App nicht zu.']],
      ['7. Beamer und zweiter Bildschirm', ['Bei einfacher Spiegelung sieht die Klasse den gesamten Bildschirm, auch die Fotoauswahl. Bei getrennter Ausgabe erhält der zweite Bildschirm nur das freigegebene Bild. Eine drahtlose Übertragung führt das Betriebssystem oder das Empfangsgerät aus, nicht die App.']],
      ['8. Arbeitsblätter als PDF', ['PDFs entstehen auf dem Gerät und nur, wenn Sie es verlangen. Wo Sie die Datei speichern oder mit wem Sie sie teilen, entscheiden Sie.']],
      ['9. Verbindungen ins Internet', ['Die App baut von sich aus keine Verbindungen ins Internet auf. Programmteile, Schrift und Sprachdaten für die Texterkennung sind enthalten. Android führt für sie die Berechtigung „Internet“ auf, weil die technische Hülle (Apache Cordova) sie mitbringt.', 'Die App enthält keinen In-App-Kauf.']],
      ['10. Bezug der App und Kontakt', ['Laden Sie die App über einen App-Vertrieb, verarbeitet dessen Betreiber eigenständig Daten, etwa Konto, Gerät und Zeitpunkt. Dafür gelten seine Datenschutzbestimmungen.', 'Schreiben Sie uns eine E-Mail, verwenden wir Ihre Angaben, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. f DSGVO, bei Vertragsfragen lit. b).']],
      ['11. Ihre Rechte', ['Ihnen stehen die Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch nach Art. 15 bis 21 DSGVO zu sowie ein Beschwerderecht bei einer Aufsichtsbehörde. Auf die Daten in der App hat der Anbieter keinen Zugriff. Sie können sie dort selbst löschen.']],
      ['12. Änderungen', ['Diese Erklärung wird angepasst, sobald sich Funktionen der App ändern, die für den Datenschutz erheblich sind.']]
    ],
    en: [
      ['1. Controller', ['The controller within the meaning of Art. 4 (7) GDPR is:', owner('Owner', 'Germany'), 'Email: ' + MAIL, 'No data protection officer has been appointed, as the conditions of Art. 37 GDPR and § 38 BDSG are not met.']],
      ['2. Principle', ['Zeigewerk works on your device. The provider runs no server for the app and receives no photos, texts or usage data. There are no user accounts, no advertising and no analytics or tracking services.']],
      ['3. During a lesson', ['Photos, PDF pages, texts, covers and marks are held in memory. “End” removes them unless you chose “Save” first. The app does not change or delete originals in your gallery or files.',
        'Cropping, straightening, contrast and text recognition run on the device. “Redact” removes the pixels from the working copy. Handwriting and content may still identify a person.']],
      ['4. What is stored permanently', ['Only if you ask for it, the app stores on the device:',
        ['Lessons: the cleaned pictures or the text, covers and their order, marks drawn in the preview, the question, the name you give and the time', 'Templates: areas, their shape and order only, no picture and no text', 'Settings: language, appearance, contrast of the covers, chosen tools and whether the introduction is finished'],
        'Lessons are kept in the app’s database (IndexedDB), templates and settings in its local storage. The app does not transmit them. Saved lessons, including name and time, are encrypted (AES-256-GCM). In the installed app the operating system’s key store protects the key, which stays on this device. Lessons can therefore not be moved to another device. If Zeigewerk runs in a browser, the key is kept in the browser’s storage and protects less well. Templates and settings are not encrypted. Anyone using your unlocked device can open the app and saved lessons. A saved lesson also contains what is covered. You can delete lessons and templates one by one on the start page or all at once in the settings. When you uninstall the app, the operating system normally removes its data.',
        'On Android the app is set not to take part in device backups. The provider cannot fully rule out backups made by the operating system or the device manufacturer.']],
      ['5. Student data', ['If you photograph or show student work, you may be processing personal data under your own responsibility. Follow your school’s rules and the law that applies to you. Redact names, and do not use names in the titles of saved lessons.']],
      ['6. Camera, photos and files', ['To take a photo your device’s camera opens; existing pictures and PDFs are chosen in the system picker. The app only receives what you take or choose there. On Android it deletes the temporary file of a new photo after importing it and at the next start.',
        'The app does not access the microphone, contacts or location.']],
      ['7. Projector and second screen', ['With simple mirroring the class sees the whole screen, including the photo picker. With separate output the second screen only receives the released picture. Wireless transmission is carried out by the operating system or the receiver, not by the app.']],
      ['8. Worksheets as PDF', ['PDFs are created on the device and only when you ask for them. You decide where to save the file and whom to share it with.']],
      ['9. Internet connections', ['The app does not open internet connections of its own accord. Libraries, font and language data for text recognition are included. Android lists the “internet” permission because the technical shell (Apache Cordova) brings it along.', 'The app contains no in-app purchase.']],
      ['10. Getting the app and contact', ['If you download the app from an app store, its operator processes data independently, such as account, device and time. Its privacy policy applies.', 'If you email us, we use your details to answer your request (Art. 6 (1) (f) GDPR, for contract matters (b)).']],
      ['11. Your rights', ['You have the rights of access, rectification, erasure, restriction of processing, data portability and objection under Art. 15 to 21 GDPR, and the right to lodge a complaint with a supervisory authority. The provider has no access to the data in the app. You can delete it there yourself.']],
      ['12. Changes', ['This policy is updated whenever functions of the app that matter for data protection change.']],
      ['', ['This English version is provided for convenience; the German version is legally binding.']]
    ]
  };
  const help = {
    de: [
      ['Ein Foto zeigen', ['Wähle auf der Startseite ein Foto oder eine PDF-Seite. Du siehst zuerst eine Vorschau. Erst mit „Zeigen“ gibst du das Foto für die Klasse frei. Unter „Mehr“ kannst du es zuschneiden und Namen schwärzen.']],
      ['Einfache Ansicht', ['Am Anfang zeigt die App nur die wichtigsten Knöpfe. Gerade ziehen, Kontrast, Fokuslicht, Lupe, Lesefenster, Texterkennung und Schablonen kommen mit „Alle Werkzeuge zeigen“ unter „Mehr“ dazu. In den Einstellungen wechselst du hin und zurück.']],
      ['Mehrere Fotos', ['Wähle gleich mehrere aus oder nimm mit „Foto dazu“ weitere auf, bis zu zwölf. Zum Blättern wischst du über das Bild oder tippst auf die Pfeile.', 'Ein Foto, das du selbst noch nicht vor dir hattest, erscheint zuerst nur als Vorschau.']],
      ['Stellen abdecken', ['Schalte „Abdecken“ ein und ziehe über die Stelle. Das geht in der Vorschau und mitten in der Stunde.', 'Mit „Zeigen“ schaltet sich „Abdecken“ von selbst aus. Tippe dann auf eine Abdeckung, um sie zu öffnen oder zu schließen. Verschieben, ordnen und löschen kannst du sie unter „Mehr“.']],
      ['Formen', ['Neben dem Rechteck gibt es Kreis und Freihand. Die Auswahl erscheint, sobald „Abdecken“ eingeschaltet ist. Mit „Freihand“ umfährst du die Stelle, der Umriss schließt sich von selbst.']],
      ['Markieren', ['„Markieren“ bietet Textmarker, Farbfläche, Einkreisen, Pfeil und Stift in fünf Farben. Für feine Striche zoome vorher hinein.', 'Was du in der Vorschau zeichnest, bleibt erhalten, liegt unter den Abdeckungen und wird mit der Stunde gespeichert. Was du nach „Zeigen“ zeichnest, verschwindet mit „Neu verdecken“ und am Ende der Stunde.']],
      ['Laserpunkt', ['Halte den Finger auf dem Bild oder schalte „Laser“ ein. Der Punkt liegt ein Stück über dem Finger.']],
      ['Vergleichen und Lückentext', ['Beim Vergleich deckst du denselben Schritt in zwei Lösungen gemeinsam auf. Beim Lückentext tippst du die Wörter an, die fehlen sollen.']],
      ['Schwärzen oder abdecken?', ['Schwärzen entfernt Namen endgültig aus der Arbeitskopie. Abdecken ist nur für die Klasse gedacht und lässt sich wieder öffnen.']],
      ['Beamer', ['Bei Spiegelung sieht die Klasse alles, was auf deinem Gerät zu sehen ist. Mit „Beamer testen“ prüfst du, ob dein Gerät ein eigenes Bild ausgeben kann.']]
    ],
    en: [
      ['Show a photo', ['Choose a photo or a PDF page on the start page. You see a preview first. The class only sees the photo once you tap “Show”. Under “More” you can crop it and redact names.']],
      ['Simple view', ['At first the app only shows the most important buttons. Straightening, contrast, spotlight, magnifier, reading window, text recognition and templates appear with “Show all tools” under “More”. You can switch back and forth in the settings.']],
      ['Several photos', ['Choose several at once or add more with “Add photo”, up to twelve. To turn the page, swipe across the picture or tap the arrows.', 'A photo you have not looked at yet appears as a preview first.']],
      ['Cover parts', ['Switch on “Cover” and drag over the area. This works in the preview and in the middle of a lesson.', '“Show” switches “Cover” off by itself. Then tap a cover to open or close it. You can move, reorder and delete covers under “More”.']],
      ['Shapes', ['Besides the rectangle there are circle and freehand. The choice appears once “Cover” is switched on. With “Freehand” you trace the area and the outline closes by itself.']],
      ['Highlighting', ['“Highlight” offers highlighter, colour box, circle, arrow and pen in five colours. Zoom in first for fine lines.', 'What you draw in the preview stays, lies underneath the covers and is saved with the lesson. What you draw after “Show” disappears with “Cover again” and at the end of the lesson.']],
      ['Laser dot', ['Hold your finger on the picture or switch on “Laser”. The dot appears a little above your finger.']],
      ['Comparing and gap texts', ['When comparing, you uncover the same step in two solutions together. In a gap text, you tap the words that should be missing.']],
      ['Redact or cover?', ['Redacting removes names from the working copy for good. Covering is only meant for the class and can be opened again.']],
      ['Projector', ['With mirroring the class sees everything on your device. Test the projector to check whether your device can show a separate picture.']]
    ]
  };
  window.TR = window.TR || {};
  window.TR.legal = { VERSION, imprint, privacy, help };
})();
