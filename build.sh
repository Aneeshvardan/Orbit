#!/bin/zsh
set -e
cd "$(dirname "$0")"
swiftc -parse-as-library -module-cache-path "${TMPDIR:-/private/tmp}/orbit-swift-cache" -target arm64-apple-macos26.0 Reminders.swift -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker Reminders.plist -o OrbitReminders
swiftc -parse-as-library -module-cache-path "${TMPDIR:-/private/tmp}/orbit-swift-cache" -target arm64-apple-macos26.0 Ask.swift -o Ask
