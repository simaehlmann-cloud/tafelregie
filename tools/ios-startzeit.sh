#!/usr/bin/env bash
# Misst, ob das Lauschen auf Käufe den Start bremst: abwechselnd ohne, mit und in der alten Fassung (Commit 2efb6c9, auf dem Hauptthread), jeweils frisch installiert.
# Vorher: bash tools/ios-projekt.sh
set -euo pipefail
cd "$(dirname "$0")/.."
KENNUNG=de.wisdompeak.zeigewerk; WWW=platforms/ios/www; Q=$(find platforms/ios/App -name ZeigewerkKauf.swift | head -1)
cat > "$WWW/startzeit.js" <<'JS'
document.addEventListener('deviceready', () => { const n = performance.getEntriesByType('navigation')[0] || {}; localStorage.setItem('startzeit', [n.responseEnd, n.domInteractive, performance.now()].map(v => Math.round(v || 0)).join(' ')); });
JS
sed -i '' 's#</body>#<script src="startzeit.js"></script></body>#' "$WWW/index.html"
O=plugins-src/cordova-plugin-zeigewerk-kauf/src/ios; D=$(dirname "$Q")
for V in alt mit ohne; do
  if [ $V = alt ]; then for F in Vollversion ZeigewerkKauf; do git show "2efb6c9:$O/$F.swift" > "$D/$F.swift"; done; else cp $O/*.swift "$D/"; fi
  [ $V != ohne ] || sed -i '' 's/^ *updates = shop.listen.*$//' "$Q"
  npx cordova compile ios --debug --emulator > bau.txt 2>&1 || { grep error: bau.txt; exit 1; }
  rm -rf "/tmp/$V.app"; cp -R "$(find platforms/ios/build -maxdepth 2 -name '*.app' | head -1)" "/tmp/$V.app"
done
ID=$(xcrun simctl list devices available -j | python3 -c "
import json, sys
g = [d for r, l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in l if d['name'].startswith('iPhone') and 'Duo' not in d['name']]
print(g[-1]['udid'])")
xcrun simctl boot "$ID" || true; xcrun simctl bootstatus "$ID" -b > /dev/null
# Direkt nach Bau und Start ist der Mac überlastet. Erst messen, wenn er zur Ruhe kommt, höchstens zehn Minuten warten.
for _ in $(seq 1 60); do [ "$(sysctl -n vm.loadavg | awk '{print int($2)}')" -gt 25 ] || break; sleep 10; done; uptime
echo "Reihe: Variante, Sekunden bis bereit, dann in ms: Seite geladen, aufgebaut, bereit"
for N in 1 2 3 4 5 6; do for V in alt mit ohne; do
  xcrun simctl uninstall "$ID" $KENNUNG || true; xcrun simctl install "$ID" "/tmp/$V.app"; A=$(date +%s); xcrun simctl launch "$ID" $KENNUNG > /dev/null
  DATEN=$(xcrun simctl get_app_container "$ID" $KENNUNG data); E=""
  for _ in $(seq 1 90); do sleep 1; E=$(python3 - "$DATEN" <<'PY'
import pathlib, sqlite3, sys
for p in pathlib.Path(sys.argv[1]).rglob('localstorage.sqlite3'):
    try:
        for (v,) in sqlite3.connect(p).execute("select value from ItemTable where key = 'startzeit'"): print(v.decode('utf-16-le') if isinstance(v, bytes) else v)
    except sqlite3.Error: pass
PY
); [ -z "$E" ] || break; done
  echo "ZEIT $N $V $(( $(date +%s) - A )) ${E:-keine Antwort}"
done; done
uptime
