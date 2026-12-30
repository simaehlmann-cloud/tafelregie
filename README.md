# Zeigewerk (früher TafelRegie)

Intern heißen Plugin, Datenbank und Schlüsselbund-Eintrag weiter „tafelregie“, damit gespeicherte Stunden Updates überstehen. Die Android-Kennung ist seit 1.0.0 `de.wisdompeak.zeigewerk`. Die früheren Android-Fassungen (`de.wisdompeak.tafelregie.prototyp`) sind eine andere App und werden nicht aktualisiert.

Stand: 30. Dezember 2026, Version 1.3.0. Umfang von Etappe A, dazu aus Etappe B der PDF-Import, Arbeitsblatt und Lösung als PDF, die Wortbank, gespeicherte Stunden, Texterkennung und alle fünf Fachbeispiele. Außerdem: gerade ziehen, Kontrast, Laserpunkt, Fokuslicht, Lupe, Lesefenster, Vorher/Nachher-Schieber und dritter Lösungsweg. Etappe A: zwei Lösungen vergleichen, ein Bild verdecken, Lückentext mit manuellen Lücken, zuschneiden, dauerhaft schwärzen, Masken koppeln, aufdecken, Stift, bildfreie Schablone, Mathe- und Deutschszene, technischer Versuch zur getrennten Ausgabe. Oberfläche Deutsch und Englisch, hell und dunkel. Fotos und Texte werden nicht übertragen und nur gespeichert, wenn die Lehrkraft „Speichern“ wählt.

Neu in 1.3.0: Kauf der Vollversion auf iPhone und iPad mit drei Probestunden, siehe `docs/kauf.md`. Der Timer wird nicht mehr vom Bild verdeckt, Fenster bleiben im sicheren Bereich.

Neu in 1.2.1: Vor der Texterkennung übermalt `ocr.ornaments` Zierränder, Punktreihen, Rahmen und Tabellenlinien in der Kopie für Tesseract.

Neu in 1.2.0: Form „Spalte“ verdeckt eine Liste Zeile für Zeile (`image.lines`, `lesson.rows`), zufällige Reihenfolge (`lesson.mix`, `was` merkt sich den alten Schritt), Timer im Klassenbild mit abschaltbarem Ton. Prüfung: `npm run test:more`.

Neu in 1.1.0: Abdeckungen antippen, verschieben, in der Größe ändern, umfärben und löschen. Sechs Farben. Sprachschalter auf der Startseite. Übersicht „Alle Werkzeuge“. „Text erkennen“ direkt beim Abdecken, Zeichnungen und Zierränder zählen nicht mehr als Wort, auch kleine Zeilen eines ganzen Blatts lassen sich verdecken (Mindestgröße früher 1,5 % der Bildhöhe, jetzt 0,4 %, gegen versehentliche Striche zählt die Größe auf dem Schirm). Hilfe mit Unterrichtsideen, fünf neue Beispiele, Löschen in der Stunde lässt sich zurücknehmen. Prüfung: `npm run test:edit`.

Neu in 1.0.0: Abdeckungen als Rechteck, Kreis oder Freihandform. „Markieren“ mit Textmarker, Farbfläche, Einkreisen, Pfeil und Stift in fünf Farben. In der Vorschau Gezeichnetes liegt unter den Abdeckungen und wird mitgespeichert, im Unterricht Gezeichnetes bleibt flüchtig.

Neu in 0.2.3: Bis zu zwölf Fotos oder PDF-Seiten in einer Stunde, blättern per Wischen, Pfeil oder „Nächstes Foto“. Abdeckungen und Aufdeckstand bleiben je Foto erhalten. Ein Foto, das die Lehrkraft noch nicht gesehen hat, erscheint zuerst als Vorschau. Kamera und Mehrfachauswahl haben getrennte Knöpfe, weil Cordova bei Mehrfachauswahl mit Kamera-Option nur die leere Kameradatei liefert.

Neu in 0.2.2: Der normale Start ist ein einzelnes Foto oder eine PDF-Seite. Nach der Auswahl erscheint sofort die Vorschau, „Zeigen“ gibt sie frei. „Abdecken“ zieht Abdeckungen direkt in der Stunde auf, „Anderes Foto“ wechselt das Bild. Knopfleisten mit Symbolen (`js/core/symbole.js`), Seltenes unter „Mehr“. Einstellungen, Hilfe, Datenschutz, Impressum und Lizenzen sind eingebaut (`js/core/rechtliches.js`, `tools/lizenzen.js`). Prüfung dazu: `npm run test:start`.

## Starten

- **Computer:** `www/index.html` im Browser öffnen. Kein Server nötig.
- **App** (Mac mit Xcode bzw. Android Studio):

      npm install
      npx cordova platform add android@15
      npx cordova plugin add ./plugins-src/cordova-plugin-tafelregie-display
      npx cordova run android

  iOS wird über GitHub gebaut, siehe [docs/testflight.md](docs/testflight.md).

## Geprüft

| Was | Ergebnis |
|---|---|
| Logik und Farbkontraste (`npm test`) | 40 von 40 bestanden |
| Bedienung in Chromium (`npm run test:browser`) | 22 von 22 bestanden. Tablet quer und hoch, Handy hoch und quer. Keine Netzzugriffe. |
| PDF und Arbeitsblätter (`npm run test:pdf`) | 7 von 7 bestanden: mehrseitiges PDF, Fax-Scan, gesperrtes und kaputtes PDF, zwei Seiten als A und B |
| Formen und Markierer (`npm run test:shapes`) | 9 von 9 bestanden, Tablet, Handy hoch und quer |
| Einfache Ansicht und Einführung (`npm run test:simple`) | 9 von 9 bestanden, Tablet, Handy hoch und quer |
| Stunden und Beispiele (`npm run test:lessons`) | 11 von 11 bestanden: verschlüsselt ablegen, alte Stunden umstellen, falscher Schlüssel, alles löschen, speichern, nach neuem Laden öffnen, überschreiben, löschen, Schreibfehler, Englisch, Biologie, Physik |
| Neue Werkzeuge (`npm run test:new`, `test:laser`) | 10 von 10 und 2 von 2 bestanden |
| Texterkennung | 50 von 50 Wörtern auf vier erzeugten Testseiten, auch schräg, unscharf und mit Schatten. Echte Fotos und Tempo auf dem Handy sind ungeprüft. |
| Zufallsbedienung (`npm run test:random`) | über 30.000 Schritte in vier Bildschirmgrößen ohne Fehler. Farbe unter den Abdeckungen wurde nie sichtbar, eine absichtlich eingebaute Lücke wird erkannt. |
| Ausgegebene PDFs | bestehen nur aus Seitenbildern. `pdftotext` findet 0 Zeichen, keine Schriften, Metadaten, Kommentare oder Anhänge |
| Schwärzung | Pixel der Unterrichtskopie sind im geprüften Bereich vollständig schwarz, Rückgängig ist danach gesperrt |
| Verdeckte Lösungen | In 9 Kombinationen aus Bildgröße und Zoom kommt kein Lösungspixel durch |
| Cordova-Projekt | iOS- und Android-Projekt lassen sich samt Plugin anlegen |
| Android-App | mit cordova-android 15.1 gebaut und signiert (minSdk 24, targetSdk 36). Installation in der Android-14-Simulation klappt. Die Oberfläche ließ sich dort nicht prüfen: Die Web-Ansicht der Simulation stürzt ohne Hardwarebeschleunigung auch bei einer leeren Testseite eines anderen Programms ab. |
| Android-Hülle nachgebildet (`npm run test:android`) | Kamera-Anbindung, Zurück-Taste, PDF-Übergabe und Stunde speichern bestanden, Cordova und Plugin dabei simuliert |
| iOS | baut auf GitHub, Simulatorprobe siehe [docs/testflight.md](docs/testflight.md) |

## Android bauen

Braucht Android SDK 36 und JDK 17 oder neuer. `cordova platform add android@15`, Plugin hinzufügen, dann `cordova build android --release --buildConfig build.json`. Der Testschlüssel liegt außerhalb dieses Ordners in `tafelregie-testschluessel`. Er ist nicht für den Store gedacht. Neue Testversionen müssen denselben Schlüssel und eine höhere Versionsnummer in `config.xml` haben.

- Kamera: Cordova bietet Kamera und Fotoauswahl gemeinsam an. Die Zwischendatei der Kamera wird nach der Übernahme und bei jedem App-Start gelöscht.
- PDF: Android fragt nach dem Speicherort.
- Zurück-Taste: schließt Fenster, beendet Vollbild, geht in der Vorbereitung einen Schritt zurück und fragt nach, bevor eine Stunde endet. Auf der Startseite schließt erst das zweite Drücken die App.
- Vollbild blendet Status- und Navigationsleiste aus (auf Geräten noch ungeprüft).
- Sicherung: Cloud-Sicherung und Geräteumzug sind in den App-Einstellungen ausgeschlossen, auf einem Gerät ungeprüft.

## Projektionsarten

| Art | Stand |
|---|---|
| Spiegelung (Kabel, AirPlay) | nicht auf Geräten getestet. Die Klasse sieht den ganzen Bildschirm. |
| Zweites Browserfenster am Computer | im Browser automatisch geprüft, nicht am echten Beamer |
| iPad/iPhone, eigenes Bild auf dem Beamer | nicht getestet |
| Android, eigenes Bild auf dem Beamer | nicht getestet |

Die Anzeige gilt erst als getrennt, wenn die Lehrkraft eine Prüfzahl vom Klassenbildschirm bestätigt. Danach bleibt sie neutral bis „Zeigen“. Bei Pause, Hintergrund und Trennung wird sie wieder neutral. Übertragen werden nur fertige Bilder.

**iOS 27:** Apps, die mit dem iOS-27-SDK gebaut sind, bekommen den externen Bildschirm nicht mehr automatisch. Sie müssen ihn anmelden ([Apple](https://developer.apple.com/documentation/uikit/presenting-content-on-a-connected-display)). Das Plugin enthält beide Wege. Die Compilerabfrage für Xcode 27 ist eine Annahme und beim ersten Build zu prüfen.

## Geräteversuch, der als Nächstes ansteht

1. iPad per Kabel anschließen, App starten, „Beamer“ → „Getrennte Ausgabe ausprobieren“.
2. Steht die Prüfzahl nur auf dem Beamer? Dann bestätigen.
3. Matheszene öffnen: Beamer bleibt grün bis „Zeigen“.
4. Fotoauswahl öffnen, App wechseln, Kabel ziehen und wieder anstecken. Der Beamer darf nie Auswahl, Vorbereitung oder Lösung zeigen.
5. Dasselbe mit AirPlay und einem Android-Gerät. Nur erfundene Materialien verwenden.

## Bedienentscheidungen

- **Automatisch gekoppelt:** Die erste Maske in A und die erste in B bilden Schritt 1, und so weiter. Nach Antippen einer Maske lässt sich das ändern.
- **Vollbild und Zoom:** Beim Zuschneiden, Schwärzen, Verdecken und im Unterricht. Ein Finger zeichnet, zwei Finger zoomen und verschieben. Mit + und „Verschieben“ geht es auch einhändig. Auf dem Handy sind A und B einzeln zu sehen.
- **Lückentext:** Alle Lücken sind gleich breit. Bei Textänderungen rücken Lücken mit, veränderte entfallen.
- **PDF:** Die Seite wird auf dem Gerät in ein Bild umgewandelt, die PDF-Datei selbst wird nicht behalten. pdf.js liegt vollständig bei und wird erst beim ersten PDF geladen. Chinesische, japanische und koreanische PDFs ohne eingebettete Schrift sind nicht vorgesehen.
- **Arbeitsblatt:** Verdeckte Stellen werden vor dem Speichern weiß übermalt, Lückenantworten gar nicht erst gezeichnet. Die Lösung ist eine eigene Datei mit derselben Nummerierung.
- **Laserpunkt:** Lange auf das Bild drücken oder „Laser“ einschalten und das Bild berühren. Bei Fingerbedienung liegt der Punkt etwa einen Zentimeter über dem Finger. Kurzes Tippen deckt weiter auf. Auf der Zweitanzeige liegt der Punkt an derselben Bildstelle.
- **Hilfen:** Fokuslicht, Lupe, Lesefenster und Schieber werden mit einem Finger verschoben. Die Lupe zeigt verdeckte Stellen ebenfalls verdeckt.
- **Dritter Weg:** C bleibt im Unterricht unsichtbar, bis „C zeigen“ getippt wird. Vorher zählen auch seine Schritte nicht mit.
- **Texterkennung:** Tesseract läuft auf dem Gerät und sieht nur die bereinigte Kopie. Ein Tipp auf ein erkanntes Wort verdeckt es. Handschrift und Formeln werden von Hand verdeckt.
- **Wortbank:** alphabetisch, nur auf Wunsch.
- **Gespeicherte Stunde:** Liegt in der lokalen Datenbank der App (IndexedDB) und enthält die bereinigten Bilder, Masken, Text, Arbeitsauftrag und den eingegebenen Namen. Dazu gehören Markierungen aus der Vorschau. Nicht enthalten sind Originalfotos, PDFs, Dateinamen, im Unterricht Gezeichnetes und Aufdeckzustand. Sie öffnet immer verdeckt in der Vorschau. Schlägt das Schreiben fehl, bleibt die vorige Fassung. Bei Beispielen mit Runden wird die sichtbare Runde gespeichert.
- **Formen:** Nahezu runde Ellipsen rasten beim Ziehen zum Kreis ein. Wird eine runde Abdeckung angeschnitten oder geradegezogen, wird daraus ein Vieleck, das mindestens dieselbe Fläche deckt.
- **Schablone:** Enthält nur Flächen, Formen, Gruppen und Reihenfolge. Nach dem Einpassen muss jede Fläche geprüft werden.
- **Tipp:** „Gleichzeitig“ öffnet die Gruppe, „Erst A, dann B“ nur die getippte Fläche.
- **Neu verdecken** entfernt im Unterricht Gezeichnetes und leert den Verlauf, damit „Zurück“ keine Lösung hervorholt.
- **Einfache Ansicht:** Vorgabe beim ersten Start. Knöpfe mit der Klasse `extra` sind dann ausgeblendet, Umschalten in den Einstellungen. „Alle Werkzeuge“ blendet sie ebenfalls ein und listet jedes Werkzeug mit einem Satz auf, Antippen startet es.
- **Abdeckung ändern:** Solange „Abdecken“ an ist, wählt ein Tipp eine Abdeckung aus. Verschieben und Größe ändern geht nur mit der ausgewählten, damit ein neuer Zug keine vorhandene wegschiebt und die Lösung zeigt. Griffe erscheinen nur auf dem eigenen Schirm. Bei gespiegeltem Bild sieht die Klasse sie auch.
- **Zeitmessung:** Beim Beenden steht dort die Zeit vom ersten Foto bis „Zeigen“. Sie wird nicht gespeichert.
- **Tasten:** Pfeile, Bild auf/ab und Leertaste für Schritte, P oder Punkt für Pause.

## Farben

Entwurf „Tafel“: Tafelgrün mit apricotfarbenen Klebestreifen. Alle Farben stehen in `www/js/core/theme.js`. Die neutrale Fläche der Zweitanzeige (#1d4237) steht zusätzlich in `klassenbildschirm.html` und im nativen Plugin.

## Noch nicht enthalten

Die Rechtstexte sind eingebaut, aber nicht juristisch geprüft. Support, Datenschutz und Impressum im Web (Repo simaehlmann-cloud.github.io, Ordner `rechtliches/zeigewerk/`) erzeugt `node tools/rechtsseiten.js ../simaehlmann-cloud.github.io` aus denselben Texten. Nach jeder Änderung an `rechtliches.js` neu erzeugen. Aus Etappe C: Bildfolgen.

## Offene Risiken

- Bereinigen ist keine Anonymisierung. Handschrift und Inhalt können weiter erkennbar sein.
- App-Umschalter, Kameraaufnahme ohne Galerieablage, Geräte-Backup und Verhalten nach einem App-Abbruch sind nur auf echten Geräten prüfbar.
- Gespeicherte Stunden: AES-256-GCM über WebCrypto (`www/js/platform/tresor.js`). Den Schlüssel schützt in der App Android Keystore beziehungsweise der iOS-Schlüsselbund (Plugin-Methode `key`). Er bleibt auf dem Gerät, Stunden lassen sich also nicht umziehen. Geht er endgültig verloren, sind die Stunden unlesbar, die App sagt das und löscht nichts von selbst. Im Browser liegt der Schlüssel nicht auslesbar in derselben Datenbank, das schützt deutlich schwächer. Der Keystore-Teil ist kompiliert, aber auf keinem Gerät gelaufen.
- Beim Umstellen von Stunden aus Versionen vor 0.3.0 können Reste der alten, lesbaren Fassung in den Datenbankdateien bleiben, bis das System sie aufräumt. Wer sicher gehen will, löscht die App vor dem Update.
- Das System kann Daten der Web-Ansicht bei Speichermangel löschen, das ist auf Geräten zu prüfen.
- Speichern oder Teilen der PDFs in der gebauten App ist nicht getestet.

## Aufbau

    www/js/core          Logik ohne Oberfläche, Texte DE/EN
    www/js/material      Bild laden, zuschneiden, schwärzen, Zeichenfläche
    www/js/presentation  Klassenansicht, Empfänger der Zweitanzeige
    www/js/platform      Getrennte Ausgabe, Dateien, gespeicherte Stunden
    www/examples         Zwölf Beispiele (mathe, deutsch, weitere, alltag), zwei erfundene Heftfotos
    plugins-src          Natives Plugin für die Zweitanzeige
    tests, tools         Tests, Erzeugung der Heftfotos, Webfassung

Die Texterkennung wird mit `node tools/ocr.js <Ordner>` neu gebaut (Apache-2.0, Lizenz in `www/vendor/tesseract`).

pdf.js wird mit `node tools/pdfjs.js <node_modules>` neu gebaut (Apache-2.0, Lizenzen in `www/vendor/pdfjs`).

Schrift: Andika (SIL Open Font License), Lizenz in `www/vendor/andika`.
