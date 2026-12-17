# Distributing Orbit 1.5 Preview

## Build and test

On Apple Silicon with macOS 26 and the [development tools](README.md#build-and-verification), quit Orbit Preview and run from the repository root.

```sh
./tools/package.command
(cd dist && shasum -a 256 -c SHA256SUMS)
```

This replaces the local Preview installation, runs automated tests and verifies the extracted Mac archive. Keep the existing Orbit 1.4 app for daily use. Quit it before testing voice commands. The preview has separate preferences and storage. Back up your data before importing anything.

- `dist/Orbit-Preview-1.5-macOS-arm64.zip` contains the Mac app. The default local signature checks integrity. Gatekeeper can block this build on another Mac.
- `dist/Orbit-Pocket-web.zip` contains static web files. Extract them together into a dedicated HTTPS directory and open it in a phone browser. Add the page to the home screen, load it online once, then test reopening offline.

Pocket uses HTML, CSS, JavaScript, browser storage and a service worker. Search tasks and notes, star tasks and set due times. Export JSON from one device and import on the other. Matching IDs are skipped, so edits do not synchronize. Exports contain plain text. Keep backups private because clearing site data can erase local records. Pocket has no background alerts, wake word or native phone integration.

## Before selling

- Select permanent app and helper identifiers. Test upgrades, migration, permission denial, login, model availability, speech and Reminders on clean Macs. Test Pocket offline and round-trip sample exports on iPhone and Android.
- Configure a [Developer ID Application certificate and notarization](https://developer.apple.com/macos/distribution/). Set ORBIT_SIGN_ID to its signing identity and ORBIT_NOTARY_PROFILE to a configured notarytool Keychain profile before running the packaging script. Verify the downloaded ZIP on another Mac. Keep credentials outside Git.
- Review branding, privacy disclosures, licensing, [Apple model terms](https://developer.apple.com/support/terms/acceptable-use-requirements-for-the-foundation-models-framework/) and third-party services. Weather is disabled because [Open-Meteo’s free plan](https://open-meteo.com/en/pricing) is for noncommercial use.
- Set up checkout, customer entitlements, refunds, updates and support. Keep source private. In GitHub Desktop add the local Orbit repository and publish with the private option selected.
- Plan native phone apps separately. Review [Apple background execution rules](https://developer.apple.com/app-store/review/guidelines/) and [Android microphone restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start) before promising hands-free operation.
