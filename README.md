# Mobile Applications

- app-00: Unit Converter and reference application.
- app-01: Photo Resizer.
- shared: @mobile-apps/core, reusable UI and theme.

Install once at this directory with npm ci. Start each app independently:

```sh
cd app-00
npx expo start
```

Or run the same command from app-01. Root shortcuts are npm run start:00 and npm run start:01. On PowerShell with script restrictions, use npm.cmd and npx.cmd.

Run npm run check at the root. Each app also provides doctor, check:dependencies and export:android scripts. See ARCHITECTURE.md for package boundaries and adding future apps.

Android identities are com.mahmoudkhalil.unitconverter and com.mahmoudkhalil.photoresizer. Versions and EAS builds are independent. Each app's production profile produces an AAB; preview produces an APK. EAS authentication and separate project linkage/signing are required. No Play submission or physical device verification has been performed.

The inactive original root Expo starter and apps/photo-resizer starter are preserved locally and excluded from the active workspace. They are not part of either application's build. Backups are in ignored .workspace-backup/.
