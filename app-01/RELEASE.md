# Android release checklist

## Before release

1. Source/assets upload to Expo EAS is authorized. Log into the intended Expo account, run EAS init from app-01, and review its owner/project linkage. Use a different EAS project from app-00.
2. Configure the intended Android signing credentials and build the production AAB. Store signing material outside Git.
3. Build a preview APK or use a Play internal testing track for the Galaxy A52s test below.
4. Confirm the provisional package com.mahmoudkhalil.photoresizer and app name before first upload. Increment versionCode for later uploads.
5. Review the npm audit advisories recorded during release preparation. Compatible fixes were attempted; avoid downgrading Expo or forcing breaking dependency updates.
6. Create the Play listing, contact details, hosted privacy policy, screenshots, feature graphic, content rating, audience, ads and Data safety declarations. Review these against the final signed artifact.
7. Upload to internal testing, complete device checks and Play's required testing/account checks, then approve production publication. This work does not submit or publish to Play.

## Galaxy A52s final test

- Cold-launch and relaunch; verify splash, icon, safe areas and system back gesture.
- Pick landscape/portrait JPEG, transparent PNG and a large camera photo; cancel the picker once.
- Resize to each preset and a custom width; inspect exported dimensions and orientation.
- Try blank width, 0 and 4097; confirm validation without a crash.
- Compare JPEG quality choices; verify PNG transparency and the original remains unchanged.
- Export through an installed share destination; open the saved file outside the app.
- Cancel sharing, replace the selected photo and resize repeatedly; check for stale output and freezes.
- Test airplane mode, light/dark theme, larger system fonts and keyboard scrolling.
- Relaunch after export and confirm the exported copy still exists in its destination.

## Privacy policy draft (publish with developer contact details)

Photo Resizer processes photos locally on your device. It has no account system, analytics or advertising and does not upload photos to a server. You select individual photos through the operating system photo picker. Generated copies remain in temporary app storage until you export them. Exporting uses your chosen destination app, whose privacy policy applies. Clearing app storage or uninstalling removes temporary app data; exported copies remain in their chosen destination. The app developer does not receive your photos. Add the developer's public contact details before hosting this policy for Google Play.
