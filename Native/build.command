#!/bin/zsh
set -eu
cd "$(dirname "$0")/.."
name="Orbit Preview"
identifier=app.orbitdesktop.preview
if [[ "${ORBIT_NEXT:-0}" == 1 ]]; then
  name="Orbit Next"
  identifier=app.orbitdesktop.next
fi
destination="$HOME/Applications/$name.app"
mkdir -p "$HOME/Applications"
if [[ -e "$destination" && "$(plutil -extract CFBundleIdentifier raw "$destination/Contents/Info.plist" 2>/dev/null || true)" != "$identifier" ]]; then
  echo "Another app uses this name. Existing application preserved."
  exit 1
fi
stage=$(mktemp -d "$HOME/Applications/.orbit-build.XXXXXXXX")
bundle="$stage/$name.app"
mkdir -p "$bundle/Contents/"{MacOS,Resources,Helpers}
cp Native/Info.plist "$bundle/Contents/Info.plist"
if [[ "$name" == "Orbit Next" ]]; then
  info="$bundle/Contents/Info.plist"
  plutil -replace CFBundleIdentifier -string "$identifier" "$info"
  plutil -replace CFBundleName -string "$name" "$info"
  plutil -replace CFBundleDisplayName -string "$name" "$info"
  plutil -replace CFBundleShortVersionString -string 2.0 "$info"
  plutil -replace CFBundleVersion -string 9 "$info"
fi
swiftc -O -parse-as-library -module-cache-path "${TMPDIR:-/private/tmp}/orbit-swift-cache" -target arm64-apple-macos26.0 Native/*.swift -o "$bundle/Contents/MacOS/Orbit"
swiftc -O -parse-as-library -module-cache-path "${TMPDIR:-/private/tmp}/orbit-swift-cache" -target arm64-apple-macos26.0 Reminders.swift -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker Reminders.plist -o "$bundle/Contents/Helpers/OrbitReminders"
mkdir -p build/Orbit.iconset
swift -module-cache-path "${TMPDIR:-/private/tmp}/orbit-swift-cache" tools/Icon.swift build/Orbit.iconset
python3 tools/iconset.py "$bundle/Contents/Resources/Orbit.icns"
cp build/phone-*.png mobile/
cp assistant.js voice.js desk.js Native/mac.js Native/features.js Native/profile.js "$bundle/Contents/Resources/"
python3 - "$bundle/Contents/Resources" <<'PY'
from pathlib import Path
import sys
import os
folder=Path(sys.argv[1])
s=Path('index.html').read_text()
if os.environ.get('ORBIT_NEXT')=='1':
    s=s.replace('</style>',Path('Native/workspace.css').read_text()+'</style>')
    s=s.replace('<div id="assistant">','<div id="assistant"><div class="sessionBar"><small>CONVERSATION</small><button id="newTopic">New topic</button></div>')
    s=s.replace('<div class="row"><input id="ask"', '<div class="row composer"><input id="ask"')
    s=s.replace('<div class="row"><label><input type="checkbox" id="offline"', '<details><summary>Listening &amp; follow-ups</summary><div class="row"><label><input type="checkbox" id="offline"')
    s=s.replace('<details><summary>Conversation ·', '</details><details><summary>Conversation ·')
s=s.replace('<header>',Path('Native/welcome.html').read_text()+'<header>')
s=s.replace('<script src="desk.js"></script>', '<script src="profile.js"></script><script src="desk.js"></script>')
s=s.replace("voice=localStorage.voice!=='0'", "voice=localStorage.voice==='1'")

s=s.replace('</style>',Path('Native/features.css').read_text()+'</style>')
s=s.replace('<details id="shortcutsMac"',Path('Native/features.html').read_text()+'<details id="shortcutsMac"')
s=s.replace('<script src="desk.js"></script>','<script src="desk.js"></script><script src="features.js"></script>')
s=s.replace('<script src="assistant.js">','<script src="mac.js"></script><script src="assistant.js">')
s=s.replace('setInterval(render,60000)','setInterval(render,60000);bootMac().catch(()=>problem("Orbit could not start the Mac voice service. Quit and reopen the app."))')
s=s.replace('Saved in this browser · Keep this tab open and your Mac awake for reminders.','Stored on your Mac · Orbit stays in the menu bar when you close this window.')
s=s.replace('Mac controls and on-device questions need Start Orbit.command. Questions require a local model. Saved notes stay in this browser.','Questions use Apple Intelligence. Notes are stored inside Orbit.')
s=s.replace('Drafts autosave in this browser.', 'Drafts autosave on this Mac.')
s=s.replace('Apple Intelligence or an existing local Ollama model','the Apple Intelligence model on your Mac')
s=s.replace('Chrome may process audio online.', 'Audio stays on your Mac.')
s=s.replace('Orbit · Personal reminders','Orbit · Personal assistant')
s=s.replace('Speak also listens for follow-up answers.', 'Input mode ·')
s=s.replace('Try “Hey Orbit,','Try “Orbit,')
s=s.replace('<title>', '''<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'"><title>''')
for name in ('mac','assistant','voice','desk','features','profile'):
    code=(folder/(name+'.js')).read_text()
    assert '</script>' not in code
    s=s.replace('<script src="'+name+'.js"></script>','<script>\n'+code+'\n</script>')
(folder/'index.html').write_text(s)
for js in folder.glob('*.js'): js.unlink()
PY
plutil -lint "$bundle/Contents/Info.plist"
identity="${ORBIT_SIGN_ID:--}"
codesign --force --options runtime --sign "$identity" --identifier "${identifier}.reminders" "$bundle/Contents/Helpers/OrbitReminders"
codesign --force --options runtime --sign "$identity" --entitlements Native/Orbit.entitlements --identifier "$identifier" "$bundle"
codesign --verify --deep --strict "$bundle"
codesign -d --entitlements - --xml "$bundle" | python3 -c 'import plistlib,sys
if plistlib.loads(sys.stdin.buffer.read()).get("com.apple.security.device.audio-input") is not True:
    sys.exit("Missing microphone entitlement")'
if [[ -d "$destination" ]]; then mv "$destination" "$stage/previous.app"; fi
mv "$bundle" "$destination"
rmdir "$stage" 2>/dev/null || true
echo "Built $destination"
