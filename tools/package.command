#!/bin/zsh
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/dist"
app="$HOME/Applications/Orbit Preview.app"
mkdir -p "$out"
./Native/build.command
node Native/test.cjs
node tools/test-mobile.cjs
node test.cjs
python3 test_server.py
version=$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")
zipfile="$out/Orbit-Preview-$version-macOS-arm64.zip"
pocket="$out/Orbit-Pocket-web.zip"
if [[ -n "${ORBIT_NOTARY_PROFILE:-}" ]]; then
    [[ -n "${ORBIT_SIGN_ID:-}" && "$ORBIT_SIGN_ID" != "-" ]] || { echo "Set a Developer ID Application identity first"; exit 1; }
    ditto -c -k --keepParent "$app" "$out/submit.zip"
    xcrun notarytool submit "$out/submit.zip" --keychain-profile "$ORBIT_NOTARY_PROFILE" --wait
    xcrun stapler staple "$app"
    xcrun stapler validate "$app"
    spctl -a -t exec -vv "$app"
else
    echo "Development preview only. No notarization requested."
fi
stage=$(mktemp -d)
ditto -c -k --norsrc --keepParent "$app" "$stage/mac.zip"
ditto -x -k "$stage/mac.zip" "$stage/verify"
codesign --verify --deep --strict "$stage/verify/Orbit Preview.app"
mv "$stage/mac.zip" "$zipfile"
(cd mobile && zip -q -X "$stage/pocket.zip" index.html manifest.webmanifest pocket.css pocket.js data.js sw.js phone-*.png)
unzip -tq "$stage/pocket.zip"
mv "$stage/pocket.zip" "$pocket"
(cd "$out" && shasum -a 256 "${zipfile:t}" "${pocket:t}" > SHA256SUMS)
echo "Archives verified in $out"
