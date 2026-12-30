#!/usr/bin/env bash
# Legt das iOS-Projekt an und prüft, was Apple beim Upload beanstanden würde. Läuft auch unter Linux.
# Aufruf im Projektordner: bash tools/ios-projekt.sh
# Danach mit „cordova compile ios“ bauen, nicht mit „build“: build bereitet neu vor und überschreibt das Privacy-Manifest.
# BUILD_NUMMER setzt CFBundleVersion. Jede hochgeladene Nummer ist bei Apple verbraucht.
set -euo pipefail
cd "$(dirname "$0")/.."
KENNUNG=de.wisdompeak.zeigewerk
[ -e platforms/ios ] || { npx cordova platform add ios --nosave; npx cordova plugin add ./plugins-src/cordova-plugin-tafelregie-display ./plugins-src/cordova-plugin-zeigewerk-kauf --nosave; }
npx cordova prepare ios
MANIFEST=platforms/ios/App/PrivacyInfo.xcprivacy
[ -f "$MANIFEST" ] || { echo "::error::Cordova legt $MANIFEST nicht mehr an."; exit 1; }
cp res/ios/PrivacyInfo.xcprivacy "$MANIFEST"
BUILD_NUMMER="${BUILD_NUMMER:-}" KENNUNG="$KENNUNG" python3 - <<'PY'
import os, plistlib, re, sys
P = 'platforms/ios/App/App-Info.plist'
X = 'platforms/ios/App.xcodeproj/project.pbxproj'
with open(P, 'rb') as f: d = plistlib.load(f)
pbx = open(X).read()
if os.environ['BUILD_NUMMER']:
    pbx = re.sub(r'CURRENT_PROJECT_VERSION = [^;]+;', f"CURRENT_PROJECT_VERSION = {os.environ['BUILD_NUMMER']};", pbx)
    open(X, 'w').write(pbx)
xml = open('platforms/ios/App/config.xml').read()
version = re.search(r'<widget[^>]* version="([^"]+)"', open('config.xml').read()).group(1)
szenen = d.get('UIApplicationSceneManifest', {}).get('UISceneConfigurations', {}).get('UIWindowSceneSessionRoleApplication', [{}])
pruefen = {
    'Kennung': set(re.findall(r'PRODUCT_BUNDLE_IDENTIFIER = "?([^;"]+)', pbx)) == {os.environ['KENNUNG']},
    'Version': re.fullmatch(r'\d+\.\d+\.\d+', version) is not None,
    'Exporterklärung': d.get('ITSAppUsesNonExemptEncryption') is False,
    'Kameratext': 'Kamera' in d.get('NSCameraUsageDescription', ''),
    'Szenen (ohne sie startet die App ab iOS 27 nicht)': 'SceneDelegate' in szenen[0].get('UISceneDelegateClassName', ''),
    'iPhone und iPad': set(re.findall(r'TARGETED_DEVICE_FAMILY = "?([\d,]+)', pbx)) == {'1,2'},
    'Plugin angemeldet': 'TafelRegieDisplay' in xml,
    'Plugin im Projekt': 'TafelRegieDisplay.swift' in pbx or 'TafelRegieDisplay.swift' in ''.join(open(os.path.join(r, n), errors='ignore').read() for r, _, fs in os.walk('platforms/ios') for n in fs if n == 'Package.swift'),
    'Kauf angemeldet': 'ZeigewerkKauf' in xml and 'Vollversion.swift' in pbx,
    'Sprachdateien': all(f'{l}.lproj' in pbx for l in ('de', 'en')),
}
for k, ok in pruefen.items(): print(('ok      ' if ok else 'FEHLER  ') + k)
schlecht = [k for k, ok in pruefen.items() if not ok]
if schlecht: sys.exit('::error::Projekt fehlerhaft: ' + ', '.join(schlecht))
print('Version', version, 'Build', *set(re.findall(r'CURRENT_PROJECT_VERSION = ([^;]+)', pbx)))
PY
