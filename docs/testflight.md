# iOS-Build und TestFlight

Gebaut wird auf einem Mac von GitHub: **Actions → iOS → Run workflow**.

| Ziel | Was passiert | Braucht |
|---|---|---|
| `probe` | Tests, Bau für den Simulator, Start auf iPad und iPhone mit Selbsttest, Bildschirmfotos | nichts |
| `testflight` | Tests, signierter Bau, Prüfung und Upload zu App Store Connect | sechs Secrets |

## Feste Angaben

- Kennung: `de.wisdompeak.tafelregie`. Sie steht in `config.xml` (`ios-CFBundleIdentifier`) und in den drei Skripten `tools/ios-*.sh`. Nach dem ersten Upload ist sie nicht mehr änderbar.
- Version: `version` in `config.xml`. Die Build-Nummer vergibt der Workflow selbst.
- Mindestens iOS 16, iPhone und iPad.

## Secrets (Settings → Secrets and variables → Actions)

| Name | Inhalt |
|---|---|
| `IOS_CERTIFICATE_P12_BASE64` | Apple-Distribution-Zertifikat mit privatem Schlüssel, `.p12`, in Base64 |
| `IOS_CERTIFICATE_PASSWORD` | Passwort der `.p12` |
| `IOS_PROVISIONING_PROFILE` | App-Store-Connect-Profil für die Kennung oben, in Base64 |
| `ASC_KEY_ID` | Schlüssel-ID der App-Store-Connect-API |
| `ASC_ISSUER_ID` | Aussteller-ID der App-Store-Connect-API |
| `ASC_KEY_P8` | ganzer Inhalt der `.p8`-Datei |

Team und Signier-Identität liest `tools/ios-signieren.sh` aus Profil und Zertifikat. Schlüsseldateien gehören nie in dieses Repository, `.gitignore` sperrt die üblichen Endungen.

## Verschlüsselung

`ITSAppUsesNonExemptEncryption` steht auf `false`. Die App nutzt Verfahren des Systems. pdf.js bringt zusätzlich RC4 und AES mit, um geschützte PDFs zu lesen. Nach [Apples Tabelle](https://developer.apple.com/help/app-store-connect/reference/export-compliance-documentation-for-encryption) verlangt ein Standardverfahren außerhalb des Betriebssystems eine französische Erklärung, wenn die App im App Store in Frankreich erscheint. Vor einem Store-Start dort also klären oder Frankreich auslassen.
