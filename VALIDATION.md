# Validation and release state

Completed on October 8, 2026. No physical Galaxy A52s or interactive browser testing was performed; the browser tool reported no available browser.

| Check | Unit Converter | Photo Resizer | Shared core |
| --- | --- | --- | --- |
| Strict TypeScript | Passed | Passed | Passed |
| Lint | Passed | Passed | Passed |
| Business-logic tests | 5 passed, including all unit-pair round trips | 3 passed | Checked through app compilation |
| Expo Doctor | 21/21 passed | 21/21 passed after SDK patch correction | Not an Expo application |
| Expo dependency validation | Passed | Passed | Matching peer dependencies |
| Android production JS/Hermes export | Passed | Passed | Resolved in both bundles |
| Independent Metro startup | Passed, port 8081 | Passed, port 8082 | Single workspace package |
| HTTP initial page and Android manifest | 200, correct title/identity | 200, correct title/identity | Resolved in both apps |
| Android native prebuild | Passed | Passed | Standard Expo monorepo resolution |
| Signed Play Store AAB | Blocked by upload approval/account setup | Attempt failed: no Expo account logged in | Included in each app build |

Both apps are version 1.0.0 with independently managed Android versionCode 1. Unit Converter uses com.mahmoudkhalil.unitconverter/app-00; Photo Resizer uses com.mahmoudkhalil.photoresizer/app-01. Their icons, native packages, routes, metadata and EAS files are separate.

Unit Converter's unnecessary broad storage/media, camera, microphone, overlay and vibration permissions are blocked. Photo Resizer uses the system photo picker and Android share sheet, with unnecessary broad media/camera/microphone permissions also blocked. Prebuild is configuration validation, not a signed native compilation.

No custom Metro resolver configuration was necessary. npm's dependency tree shows one deduplicated React/React Native runtime. The root lockfile is authoritative; install using npm ci at mobile-apps. Generated Android directories and bundles are ignored.

A clean lockfile reinstall with npm ci --ignore-scripts --prefer-offline --no-audit succeeded. TypeScript, lint and all eight tests passed again after that reinstall.

Remaining dependency advisories are documented in SECURITY.md. Color-environment bundler warnings were traced to simultaneous FORCE_COLOR/NO_COLOR host settings and removed by clearing NO_COLOR for subsequent checks. ESLint 9's deprecation warning comes from the SDK-compatible lint toolchain; it did not cause lint failure. Native install-script approval notices were investigated: lint, TypeScript and native dependency checks work without manually approving additional scripts.

## Finish Android release

Authorize Unit Converter source/assets upload to Expo EAS. Log into the intended Expo account with npx eas-cli@24.10.0 login. Run EAS init separately from each app directory, verify each distinct project linkage, configure signing and run npm run build:android from that app. No credentials or project IDs are invented or committed.

Review dependency advisories, test a preview APK or Play internal-track build on the A52s, and complete the Play listing, contact details, privacy policy, screenshots, Data safety, rating and account/testing requirements. No Play submission or production tag has been created.

## A52s: Unit Converter

1. Start app-00 with npx expo start and open it in compatible Expo Go, or install its preview build.
2. Test every category; verify 1 mile = 1609.344 meters, 0 C = 32 F, -40 C = -40 F, 1 kB = 1000 B and 1 KiB = 1024 B.
3. Swap units; test decimal/comma input, blank input, invalid pasted text, negative length and temperature below absolute zero.
4. Test dark/light theme, larger fonts, keyboard scrolling, back navigation, airplane mode and relaunch.

## A52s: Photo Resizer

1. Start app-01 separately or install its own preview build.
2. Select portrait/landscape JPEG, transparent PNG and a large photo. Cancel selection once.
3. Test presets/custom width, empty/zero/out-of-range widths, JPEG quality and PNG transparency.
4. Export, open the saved copy outside the app and inspect dimensions/orientation. Confirm the original is unchanged.
5. Cancel sharing, replace the photo and resize repeatedly. Check dark/light theme, larger fonts, keyboard, airplane mode and relaunch.
