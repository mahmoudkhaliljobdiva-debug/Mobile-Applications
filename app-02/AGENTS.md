# App 02 — PDF Studio

- This is a standalone Android-first PDF utility using the root npm workspaces.
- Keep app-00 Unit Converter, app-01 Photo Resizer and shared @mobile-apps/core architecture intact.
- Put generic reusable components in shared only when they are actually used by multiple apps; no cross-app imports.
- Do not introduce authentication, servers or PDF uploads. All conversion happens on device.
- Keep the premium frosted glass interface readable on low-end Android devices.
- PDF manipulation relies on pdf-lib, image normalization on Expo image manipulator, text PDF on expo-print.
- No misleading compression/OCR claims. Encryption, OCR and deep PDF compression are out of scope.
- Never publish publicly or use production ads without separate review.
