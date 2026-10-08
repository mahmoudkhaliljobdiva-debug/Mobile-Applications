# Mobile application architecture

```text
mobile-apps/
  app-00/    Unit Converter (reference app)
  app-01/    Photo Resizer
  shared/    @mobile-apps/core
```

Both apps depend on shared; neither depends on or imports from the other. Conversion categories/formulas remain in app-00. Image selection/resizing/compression/export remain in app-01.

The shared package contains AppScreen (safe areas, scrolling and keyboard handling), AppButton, AppCard, ThemedText, ThemedView, useTheme, Colors, Fonts, Spacing and component prop types. It has no analytics, ads, storage or permission abstraction because neither app needs a common implementation of those services.

One root npm workspace installation and lockfile manage dependencies. Shared uses React/React Native peer dependencies. Expo's standard Metro configuration handles the workspace without custom resolver aliases. Apps keep separate routes, assets, metadata, Android package IDs and eas.json files. Run EAS commands from the app directory; the uploaded repository must include the root package files and shared source.

To add a future app, give it its own package/config/assets/routes, include its folder in root workspaces, declare @mobile-apps/core 1.0.0, and import the common UI. Run npm install at the root and validate the new app independently. Do not copy common implementations or app business logic.

The old root Expo starter and apps/photo-resizer starter are inactive and preserved locally. They are not members of this workspace or inputs to the two active builds. app-02 has not been created.

Git now covers mobile-apps, retaining the existing main history and remote. Only Git metadata moved from app-01 to the root, after verification of a full history bundle and metadata backup. No application source folders moved. App-01's original theme/text/view/useTheme module paths are compatibility re-exports of the shared implementation; they contain no duplicated component logic.
