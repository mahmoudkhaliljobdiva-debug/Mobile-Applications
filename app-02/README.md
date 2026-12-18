# App 02 — PDF Studio

Android-first, offline PDF tools with a modern translucent/glass-style interface.

## Architecture

This is an additional workspace in the existing repository:
- app-00: Unit Converter (unchanged)
- app-01: Photo Resizer (unchanged)
- shared: @mobile-apps/core (unchanged)
- app-02: PDF Studio

App-02 imports reusable theme tokens from @mobile-apps/core and implements PDF-specific logic in its own src/lib folder. No backend, account, cloud upload, analytics or ads.

## Working tools

1. Photos → PDF (up to 20 photos)
2. Merge PDF files
3. Extract selected pages by page number/range
4. Remove pages by page number/range
5. Reorder all pages
6. Rotate selected pages clockwise
7. Text → PDF (system HTML renderer)
8. Inspect PDF page count and size

Exports are stored in app-private device documents, and can be copied to a user-selected folder (Android Storage Access Framework) or shared using the system share sheet.

## Important limitations

- No OCR, password unlocking, PDF→images, PDF content editing, or guaranteed compression in this version. Do not claim them.
- Encrypted/damaged PDFs are not supported. Selection is capped to 40 MB per PDF and 12 MB per image for memory safety.
- Some embedded fonts and special PDF constructs might not be preserved by pdf-lib; keep original documents unchanged.
- PDFs are processed locally; exporting to another app is user-controlled.
- This build uses a temporary placeholder icon inherited from app-00. Replace with distinct PDF Studio art before Play Store submission.

## Install and run

From repository root:

`npm install`

From app-02:

`npx expo start`

To install a standalone test APK:

- GitHub Actions workflow Build PDF Studio APK on feature/app-02-pdf-glass (if GitHub Actions is enabled), or
- `npx eas-cli@24.10.0 build --platform android --profile preview` after Expo authentication/project linkage, or
- locally: `npx expo prebuild --platform android` then `cd android && ./gradlew assembleRelease` with Android SDK/JDK installed.

Production Play Store release uses the EAS `production` AAB profile and separately approved signing, metadata and privacy policy.

## Validation

`npm run typecheck --workspace app-02`
`npm run lint --workspace app-02`
`npm test --workspace app-02`
`cd app-02 && npx expo export --platform android`

Physical A52s verification: open Photos to PDF; merge 2 PDFs; extract pages; delete a page; reorder 3 pages; rotate; enter Arabic and English text; save to Downloads; share; test airplane mode. Test both themes and app relaunch.
