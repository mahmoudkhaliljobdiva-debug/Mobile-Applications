# Photo Resizer - app-01

The first application in the 30-app portfolio. An Android-first, offline photo resizer built with Expo SDK 57, Expo Router, and strict TypeScript.

## Features

- System photo picker; originals remain unchanged.
- Proportional custom width (1-4096 px) and 640/1080/1920 presets.
- Bounded output allocation (16 megapixels maximum).
- JPEG quality selection or PNG with transparency.
- Preview and Android share-sheet export.
- Light/dark theme, safe areas, keyboard scrolling, loading and error states.

Photos and exports are temporary cache files until exported to a destination chosen in the share sheet. There is no persistent history, server, account, analytics, or advertising. Closing the app starts a fresh session.

## Development and checks

Requires Node 22.13 or newer.

```sh
cd ..
npm ci
cd app-01
npm start
npm run typecheck
npm run lint
npm test
npm run doctor
npm run check:dependencies
npm run export:android
```

On PowerShell systems with script restrictions, use npm.cmd and npx.cmd.

## Android builds

Provisional identity: Photo Resizer, com.mahmoudkhalil.photoresizer, version 1.0.0, versionCode 1. Confirm the package before the first Play upload; it becomes permanent for that listing.

Production profile produces a Play Store AAB; preview profile produces an APK for device testing. No signing key or EAS project ID is committed. EAS account login, project linkage and Android signing must be configured before a native build.

```sh
npx eas-cli@24.10.0 login
npx eas-cli@24.10.0 init
npm run build:android
npx eas-cli@24.10.0 build --platform android --profile preview
```

Cloud builds upload the shared workspace to Expo. Source/assets upload has been authorized. The latest production attempt stopped because no Expo account is logged in. No AAB or APK has been generated; an Android JS bundle is not a signed app.

See RELEASE.md for remaining release checks. No physical-device test has been performed.
