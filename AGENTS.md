# Mobile Applications

- app-00 is Unit Converter and the reference application.
- app-01 is Photo Resizer. Do not rename or confuse the two.
- Reusable UI/theme infrastructure belongs in shared (@mobile-apps/core). Never import from another application.
- Keep conversion logic and photo processing in their respective apps.
- Install dependencies at the repository root with npm ci. Each app remains independently runnable from its directory.
- Read https://docs.expo.dev/versions/v57.0.0/ before changing Expo code.
- Validate with npm run check, each app's Expo Doctor/dependency check, and each app's Android export.
- Do not start app-02 until requested.
