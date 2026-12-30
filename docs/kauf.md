# Kauf der Vollversion

- Einmaliger Kauf, nicht verbrauchbar, Produktkennung `de.wisdompeak.zeigewerk.vollversion`, Preis 1,99 €. Den Preis zeigt die App so an, wie ihn der App Store liefert.
- Verkauft wird nur auf iPhone und iPad. Android-Testversion und Browserfassung sind ganz frei.
- Was zur Vollversion gehört, steht in einer Liste oben in `www/js/platform/kauf.js` (`PRO`), dort auch die Zahl der Probestunden. Ändert sie sich, auch Hilfe und Datenschutz in `www/js/core/rechtliches.js` anpassen.
- Eine Probestunde zählt beim ersten Zeigen, Speichern oder Ausgeben als PDF, je Stunde einmal. Beispiele zählen nie. Gespeicherte Stunden bleiben immer zu öffnen und zu löschen.
- Während einer Stunde gibt es kein Kaufangebot.
- StoreKit 2 ohne fremde Bibliothek: `plugins-src/cordova-plugin-zeigewerk-kauf`. Offline gilt der signierte Beleg im System und der letzte bekannte Stand.

## Prüfen

- `npm run test:shop`: Oberfläche mit nachgebildetem Store (`tests/kauf-attrappe.js`, gehört nie in die App).
- Workflow **Kaufprobe**: Kauf, Genehmigung und Erstattung mit Apples Testumgebung im Simulator (`tests/ios/kauf`).
- Von Hand in TestFlight, dort kostet der Kauf nichts: kaufen, App beenden, Flugmodus, neu starten, App löschen, neu laden, wiederherstellen.

## App Store Connect

1. Vertrag für kostenpflichtige Apps, Bank- und Steuerdaten müssen aktiv sein, sonst liefert der Store keinen Preis.
2. Kauf mit der Kennung oben anlegen. Sie ist danach nicht mehr änderbar.
3. Den ersten Kauf zusammen mit einer App-Version zur Prüfung einreichen.
