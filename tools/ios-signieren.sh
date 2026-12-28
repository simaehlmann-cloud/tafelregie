#!/usr/bin/env bash
# Richtet im GitHub-Lauf Zertifikat, Profil und Upload-Schlüssel ein und schreibt build.json für Cordova.
# Team und Signier-Identität stehen im Profil und im Zertifikat, dafür braucht es keine eigenen Secrets.
set -euo pipefail
umask 077
KENNUNG=de.wisdompeak.tafelregie
for NAME in ZERT_B64:IOS_CERTIFICATE_P12_BASE64 ZERT_PW:IOS_CERTIFICATE_PASSWORD PROFIL_B64:IOS_PROVISIONING_PROFILE ASC_KEY_ID:ASC_KEY_ID ASC_ISSUER_ID:ASC_ISSUER_ID ASC_KEY_P8:ASC_KEY_P8; do
  VAR="${NAME%%:*}"
  [ -n "${!VAR:-}" ] || { echo "::error::Secret ${NAME##*:} fehlt."; FEHLT=1; }
done
[ -z "${FEHLT:-}" ] || exit 1

# Beim Kopieren schleichen sich BOM, Leerzeichen und Zeilenumbrüche ein.
entpacken() { printf '%s' "$1" | sed $'1s/^\xEF\xBB\xBF//' | tr -d ' \t\r\n' | base64 -d > "$2" 2>/dev/null && [ -s "$2" ] || { echo "::error::Secret $3 ist kein gültiges Base64."; exit 1; }; }
ZERT="$RUNNER_TEMP/zertifikat.p12"; PROFIL="$RUNNER_TEMP/profil.mobileprovision"; PLIST="$RUNNER_TEMP/profil.plist"
trap 'rm -f "$ZERT" "$PROFIL" "$PLIST"' EXIT
entpacken "$ZERT_B64" "$ZERT" IOS_CERTIFICATE_P12_BASE64
entpacken "$PROFIL_B64" "$PROFIL" IOS_PROVISIONING_PROFILE

security cms -D -i "$PROFIL" > "$PLIST" || { echo "::error::IOS_PROVISIONING_PROFILE ist kein Profil von Apple."; exit 1; }
feld() { /usr/libexec/PlistBuddy -c "Print :$1" "$PLIST" 2>/dev/null || true; }
UUID=$(feld UUID); TEAM=$(feld TeamIdentifier:0); GILT=$(feld Entitlements:application-identifier)
[ "$GILT" = "$TEAM.$KENNUNG" ] || { echo "::error::Das Profil gehört zu einer anderen App als $KENNUNG."; exit 1; }
[ -z "$(feld ProvisionedDevices:0)" ] || { echo "::error::Das Profil ist kein App-Store-Profil. Bitte unter Distribution „App Store Connect“ wählen."; exit 1; }

BUND="$RUNNER_TEMP/signieren.keychain-db"; BUND_PW=$(uuidgen)
security create-keychain -p "$BUND_PW" "$BUND"
security set-keychain-settings -lut 21600 "$BUND"
security unlock-keychain -p "$BUND_PW" "$BUND"
security import "$ZERT" -P "$ZERT_PW" -A -t cert -f pkcs12 -k "$BUND" || { echo "::error::Zertifikat nicht lesbar. Passt IOS_CERTIFICATE_PASSWORD dazu?"; exit 1; }
security set-key-partition-list -S apple-tool:,apple: -k "$BUND_PW" "$BUND" > /dev/null
security list-keychains -d user -s "$BUND" login.keychain-db

# Das Zertifikat muss im Profil stehen, sonst scheitert Xcode später mit einer unklaren Meldung.
IDENTITAET=$(PLIST="$PLIST" BUND="$BUND" python3 - <<'PY'
import hashlib, os, plistlib, re, subprocess
with open(os.environ['PLIST'], 'rb') as f: erlaubt = {hashlib.sha1(c).hexdigest().upper() for c in plistlib.load(f)['DeveloperCertificates']}
liste = subprocess.run(['security', 'find-identity', '-v', '-p', 'codesigning', os.environ['BUND']], capture_output=True, text=True).stdout
for sha, name in re.findall(r'([0-9A-F]{40}) "([^"]+)"', liste):
    if sha in erlaubt: print(name); break
PY
)
[ -n "$IDENTITAET" ] || { echo "::error::Zertifikat und Profil passen nicht zusammen, oder das Zertifikat ist abgelaufen."; exit 1; }

ZIEL="$HOME/Library/MobileDevice/Provisioning Profiles"; mkdir -p "$ZIEL"; cp "$PROFIL" "$ZIEL/$UUID.mobileprovision"
mkdir -p "$HOME/private_keys"; printf '%s\n' "$ASC_KEY_P8" > "$HOME/private_keys/AuthKey_${ASC_KEY_ID}.p8"
jq -n --arg id "$IDENTITAET" --arg team "$TEAM" --arg prof "$UUID" \
  '{ios: {release: {codeSignIdentity: $id, developmentTeam: $team, provisioningProfile: $prof, packageType: "app-store", automaticProvisioning: false}}}' > "$RUNNER_TEMP/build.json"
echo "Signierung eingerichtet."
