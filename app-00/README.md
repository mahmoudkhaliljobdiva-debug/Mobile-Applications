# Mobile Apps Hub (app-00)

App-00 is now the installable Android apps hub with the original Unit Converter preserved in /converter.
Workspace architecture remains app-00 + app-01 + app-02 + shared (@mobile-apps/core), and applications do not import from one another.

App-00 uses a glass-style UI, Android app-scheme visibility queries, and the GitHub Releases API to display latest test APKs.
The stable prerelease tag is mobile-apps-testing-v1; version labels are sourced from its app-catalog.json asset.
Android must explicitly approve browser APK installation. App-00 does not silently install, update, or read other package versions.
Unit Converter continues functioning fully offline. The test hub can open independently installed app-01 and app-02 through their scheme URLs.

Source versions: app-00 1.1.0, app-01 1.0.0, app-02 1.0.0. Production requires stable signing and Play Store release review.
Test release page: https://github.com/mahmoudkhaliljobdiva-debug/Mobile-Applications/releases/tag/mobile-apps-testing-v1

From the repository root, run npm install, then cd app-00 and npx expo start.
Use test photos and PDFs; preview APKs are signed for testing and are not Play Store releases.
