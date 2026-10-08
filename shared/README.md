# Shared mobile core

Reusable React Native infrastructure only: AppScreen, AppButton, AppCard, ThemedText, ThemedView, useTheme, Colors, Fonts, Spacing and their prop types.

AppScreen provides safe areas, a scroll container and keyboard handling. AppButton provides accessible controls with disabled/selected states. Theme follows the device's light/dark setting and handles web hydration.

Photo resizing and conversion formulas stay inside their apps. This package has peer dependencies on React, React Native and safe-area-context; it does not own another React installation or depend on either application.

Future apps should declare @mobile-apps/core 1.0.0, join the root npm workspaces, and import components from @mobile-apps/core. Run npm install once at the repository root. Each app keeps its own Expo config, assets, routes, version and eas.json.
