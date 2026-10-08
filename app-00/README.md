# Unit Converter (app-00)

Reference app for the 30-app portfolio. Eight offline categories: length, mass, temperature, area, volume, speed, time and data storage. Includes unit selection, swapping, decimal/comma input, negative temperatures above absolute zero, validation and twelve-significant-digit display formatting.

Conversions stay in src/utils/conversion.ts. UI comes from @mobile-apps/core. No persistent history, account, network service, analytics or advertising is implemented; closing the app resets the current selection.

Install at mobile-apps with npm ci, then run npx expo start from app-00. TypeScript, lint, tests, Expo Doctor, dependency validation and Android export have npm scripts.

Identity: Unit Converter, slug app-00, com.mahmoudkhalil.unitconverter, version 1.0.0, versionCode 1. Production EAS profile produces an AAB; preview produces an APK. Log into the intended Expo account and link this app to its own EAS project before building. Never reuse app-01's EAS project ID or signing identity.

Galaxy A52s checks: 1 mile = 1609.344 meters; 0 Celsius = 32 Fahrenheit; -40 Celsius = -40 Fahrenheit; 1 kB = 1000 bytes; 1 KiB = 1024 bytes. Swap and verify the reverse result. Try decimal/comma input, blank input, invalid pasted text, negative length and below-absolute-zero temperature. Check all categories, large fonts, light/dark theme, keyboard scrolling, airplane mode and relaunch.
