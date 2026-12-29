#!/usr/bin/env bash
# Probebau ohne Apple-Konto: baut für den Simulator, startet die App auf iPad und iPhone,
# lässt tests/ios/selbsttest.js laufen und legt Bildschirmfotos in ./bilder ab.
# Vorher: bash tools/ios-projekt.sh
set -euo pipefail
cd "$(dirname "$0")/.."
WWW=platforms/ios/www
cp tests/ios/selbsttest.js "$WWW/selbsttest.js"
python3 - "$WWW/index.html" <<'PY'
import sys
p = sys.argv[1]; s = open(p).read()
open(p, 'w').write(s.replace('</body>', '<script src="selbsttest.js"></script>\n</body>'))
PY
# Beide Simulatoren starten schon während des Baus. Das iPhone Duo fällt weg, es hat zwei Bildschirme.
geraet() { xcrun simctl list devices available -j | python3 -c "
import json, sys
g = [d for r, l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in l if d['name'].startswith('$1') and 'Duo' not in d['name']]
print(g[-1]['udid'] if g else '')"; }
IPAD=$(geraet iPad); IPHONE=$(geraet iPhone)
[ -n "$IPAD" ] && [ -n "$IPHONE" ] || { echo "::error::iPad oder iPhone fehlt im Simulator."; exit 1; }
xcrun simctl boot "$IPAD" || true; xcrun simctl boot "$IPHONE" || true
npx cordova compile ios --debug --emulator
APP=$(find platforms/ios/build -maxdepth 2 -name '*.app' | head -1)
[ -n "$APP" ] || { echo "::error::Keine App gefunden."; exit 1; }
bash tools/ios-fertig-pruefen.sh "$APP"
KENNUNG=de.wisdompeak.zeigewerk; mkdir -p bilder; FEHLER=0
# Wartet höchstens zwei Minuten, bis der Selbsttest in der App fertig ist. Setzt ERGEBNIS.
warten() {
  ERGEBNIS=""
  for _ in $(seq 1 30); do
    sleep 4
    ERGEBNIS=$(python3 - "$(xcrun simctl get_app_container "$ID" "$KENNUNG" data)" <<'PY'
import pathlib, sqlite3, sys
for p in pathlib.Path(sys.argv[1]).rglob('localstorage.sqlite3'):
    try:
        for (v,) in sqlite3.connect(p).execute("select value from ItemTable where key = 'selbsttest'"):
            print(v.decode('utf-16-le') if isinstance(v, bytes) else v)
    except sqlite3.Error: pass
PY
)
    case "$ERGEBNIS" in *'"fertig"'*) break ;; esac
  done
  case "$ERGEBNIS" in *'"fertig"'*) return 0 ;; *) return 1 ;; esac
}
# Hängt der Start, zeigt das Protokoll, wo: Prozesse, Aufrufliste der App und ihre letzten Meldungen.
diagnose() {
  echo "== Diagnose $ART"; uptime
  ps -axo pid,pcpu,etime,comm | grep -E "Zeigewerk|WebKit" | grep -v grep || true
  local PID; PID=$(pgrep -nx Zeigewerk || true)
  [ -z "$PID" ] || { sample "$PID" 2 -file haenger.txt > /dev/null 2>&1 || true; sed -n '/Call graph/,/Total number/p' haenger.txt | head -60 || true; }
  xcrun simctl spawn "$ID" log show --last 3m --style compact --predicate 'process == "Zeigewerk" OR process CONTAINS "WebKit"' 2>/dev/null | grep -iE "error|fault|fail|crash|terminat|unrespons|timeout" | tail -40 | cut -c1-300 || true
}
for ART in iPad iPhone; do
  [ "$ART" = iPad ] && ID=$IPAD || ID=$IPHONE
  echo "== $ART: $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')"
  xcrun simctl bootstatus "$ID" -b > /dev/null
  xcrun simctl install "$ID" "$APP"
  xcrun simctl launch "$ID" "$KENNUNG"
  if ! warten; then
    echo "::warning::$ART: Der erste Start blieb hängen."; diagnose
    # Zweiter Start zur Unterscheidung. Der Lauf gilt trotzdem als nicht bestanden.
    FEHLER=1; xcrun simctl terminate "$ID" "$KENNUNG" || true; xcrun simctl launch "$ID" "$KENNUNG"
    warten && echo "$ART: Zweiter Start in Ordnung." || echo "$ART: Auch der zweite Start blieb hängen."
  fi
  xcrun simctl io "$ID" screenshot "bilder/$ART.png"
  # Verkleinert auch ins Protokoll, falls das Artefakt nicht erreichbar ist
  sips -Z 900 -s format jpeg -s formatOptions 60 "bilder/$ART.png" --out "$ART.jpg" > /dev/null
  echo "BILD $ART $(base64 -i "$ART.jpg" | tr -d '\n')"
  ERGEBNIS="$ERGEBNIS" python3 - <<'PY' || FEHLER=1
import json, os, sys
r = json.loads(os.environ['ERGEBNIS'] or '{}')
for k, v in r.items(): print(f'{k}: {v}')
sys.exit(0 if 'fertig' in r and not any(v.startswith('FEHLER') for v in r.values()) else '::error::Selbsttest nicht bestanden.')
PY
  xcrun simctl shutdown "$ID"
done
exit $FEHLER
