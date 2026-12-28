#!/usr/bin/env bash
# Prüft die fertig gebaute App, also genau das, was auf dem Gerät und bei Apple landet.
# Aufruf: bash tools/ios-fertig-pruefen.sh <Pfad zur .app>
set -euo pipefail
APP="$1" python3 - <<'PY'
import os, plistlib, sys
app = os.environ['APP']
def lesen(name):
    with open(os.path.join(app, name), 'rb') as f: return plistlib.load(f)
d, m = lesen('Info.plist'), lesen('PrivacyInfo.xcprivacy')
pruefen = {
    'Kennung': d['CFBundleIdentifier'] == 'de.wisdompeak.tafelregie',
    'Anzeigename': d.get('CFBundleDisplayName', d['CFBundleName']) == 'TafelRegie',
    'Exporterklärung': d.get('ITSAppUsesNonExemptEncryption') is False,
    'Kameratext': bool(d.get('NSCameraUsageDescription')),
    'Kameratext Englisch': 'camera' in lesen('en.lproj/InfoPlist.strings').get('NSCameraUsageDescription', ''),
    'iPhone und iPad': d['UIDeviceFamily'] == [1, 2],
    'Symbol': 'CFBundleIcons' in d,
    'Privacy-Manifest': bool(m['NSPrivacyAccessedAPITypes']),
    'Oberfläche': os.path.isfile(os.path.join(app, 'www/index.html')) and os.path.isfile(os.path.join(app, 'www/cordova.js')),
}
for k, ok in pruefen.items(): print(('ok      ' if ok else 'FEHLER  ') + k)
print('Version', d['CFBundleShortVersionString'], 'Build', d['CFBundleVersion'], 'SDK', d.get('DTSDKName'))
schlecht = [k for k, ok in pruefen.items() if not ok]
if schlecht: sys.exit('::error::Fertige App fehlerhaft: ' + ', '.join(schlecht))
PY
