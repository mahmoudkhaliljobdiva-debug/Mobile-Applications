# App 00 — Mobile Apps Hub + Unit Converter

The existing npm workspace architecture is preserved:
- app-00: Mobile Apps Hub / Unit Converter
- app-01: independent Photo Resizer
- app-02: independent PDF Studio
- shared: @mobile-apps/core

## Android test update flow (v1.2.0)

- A dedicated Update App 00 / Check App 00 updates button appears in the Hub.
- Companion apps have Update instead of Get latest.
- APKs download directly from the trusted GitHub test release into the Hub's **private cache**. They never appear in the system Downloads folder.
- A progress bar shows bytes and percentage when content size is known.
- Cached APKs are checked for byte size and ZIP/APK signature and reused after interrupted install attempts.
- Once the APK finishes downloading, the Hub opens Android's **system APK installer** automatically. The user must confirm the install and may need to allow installs from this source.
- Old cached APKs are cleaned on a later Hub launch.

This is NOT a silent install: Android does not allow ordinary apps to replace other installed apps without approval, and our Hub does not bypass that protection. For companion apps, the lightweight Expo build cannot reliably read their installed versionCode; the Update button remains available if the app is installed. For the Hub itself, expo-application.nativeBuildVersion is compared with the published build versionCode.

## Stable APK signing is mandatory for in-place updates

To replace an installed Android app, the updated APK must use the **same application ID and signing certificate** and a higher versionCode. Earlier GitHub Actions test releases were built with temporary debug credentials. Hence an update over one of those earlier APKs may fail with a signature mismatch.

Before promising seamless upgrades:
1. Establish a stable private test keystore and save it securely as a GitHub Actions secret, not in Git.
2. Configure all future preview builds to sign with that key.
3. Install an APK signed with this key once (if an earlier APK is signed differently, uninstalling it may be required and may lose app data).
4. Test vNext on Samsung Galaxy A52s with higher versionCode and identical signing.
5. Only then publish the new APK + matching catalog together.

Do NOT put private keys or passwords in this public repository.

## Google Play policy

The test build uses REQUEST_INSTALL_PACKAGES for an APK installer handoff. This permission is restricted on Google Play, which specifically disallows self-updating outside Play. Do not submit this test configuration to Google Play. Production releases should use Play Store-managed updates, without the sideload install permission. Native UI may later use Google Play In-App Updates. JavaScript-only changes could eventually use properly configured EAS Update, but OTA updates are NOT enabled here.

## Tests

From repository root: npm install.
From app-00: npm run typecheck && npm run lint && npm test && npx expo start.

CI builds only app-00 in the feature/app-00-update-progress branch. No production release is published automatically, because the stable signing key prerequisite is currently unverified.

The installer handoff, cache progress, and actual in-place update require physical device testing.
