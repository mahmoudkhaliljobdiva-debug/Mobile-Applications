# App 01 — Photo Resizer & Compressor

**Release 1.2.0 — Glass editor redesign**. Independently installable React Native / Expo SDK 57 / TypeScript application.

The repository architecture is unchanged:
- app-00: Main Hub and Unit Converter
- app-01: Photo Resizer (this app)
- app-02: PDF Studio
- shared: @mobile-apps/core
All four npm workspaces remain independently buildable; Photo Resizer continues to use shared design tokens.

## Features

- Dedicated home tools, focused editing tabs, pinned export, original/result preview, and session appearance controls.
- Batch resize and format conversion for up to 12 selected photos, with individual results and gallery save.

- One-tap Android image picker, original dimensions, file size and original orientation.
- Resize by desired width or 25/50/75/100% presets; aspect ratio preserved.
- JPEG, PNG and WebP for rectangular output; JPEG/WebP quality presets.
- Smart file-size target: 500 KB, 1 MB, 2 MB, 5 MB, or custom 20–10240 KB, with quality and dimension optimization.
- Crops: free rectangle, square, circle, oval, rounded rectangle, triangle, diamond, hexagon, star and heart.
- Touch-drawn **Custom Cut**: draw an outline, close it, undo the last part of the stroke or clear.
- Move or pinch a selection; zoom and center buttons; 90° rotation.
- PNG transparent mask output for shapes, including custom drawn cuts.
- Before/after preview; true measured output size and savings (may be negative if PNG is larger).
- Save to the gallery with write-only permission or export to another app through Share.
- All processing on-device; originals stay untouched. No server, tracking or account.

## Important constraints

- The app does **not** promise mathematically lossless JPEG/WebP compression or guarantee a chosen target KB/MB.
- For transparency, nonrectangular crops always export PNG; target-size mode applies to JPEG/WebP rectangles only.
- Output is bounded: rectangular edits at most 12 megapixels, masked crops at most 8 megapixels, width up to 4096 px. Very large images can hit device memory limits.
- Touch drawing closes when the user explicitly taps **Close path**; the drawn outline is not automatic AI background removal.
- Android SVG masks are rasterized by react-native-view-shot for exporting transparent PNGs. Appearance and alpha need **physical Android testing**, particularly on older devices. Hidden capture surfaces must be confirmed on a device before Play publication.
- Some outputs are temporary until saved or shared. Gallery permission must be granted to save.
- The first public store build needs distinct production signing, screenshots, privacy and quality review.

## Development

Run from repository root with Node 22:

`npm install`

From app-01:

`npx expo start`

Check:

`npm run typecheck && npm run lint && npm test`

Android CI builds app-00, app-01 and app-02, then publishes an Android test prerelease:
https://github.com/mahmoudkhaliljobdiva-debug/Mobile-Applications/releases/tag/mobile-apps-testing-v1

Test app-01 on your Samsung A52s with portrait / landscape images, a transparent PNG and a large camera photo. Verify every crop shape and custom-drawn outline, gallery save, before/after, share, target size, rotate, both themes, permission denial, cancellation, airplane mode and cold relaunch.

Native builds and CI passing **do not substitute for physical-device testing**.
