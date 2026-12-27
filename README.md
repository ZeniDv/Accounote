# CPA Logbook

*Your mistakes. Your progress. Your mastery.*

An offline-first study app for accounting students preparing for the CPALE. No account and no server: your study data stays on your device.

## Features

- Six default subjects (FAR, AFAR, AUD, TAX, RFBT, MAS) with your own topics
- Quick problem capture with an accounting toolbar and screenshots
- Ten-question concept notes and a learning gap tracker
- Spaced review at 1, 3, 7, 14 and 30 days, with mastery after three independent successes in a row
- Practice mode, progress charts, search and filters
- Custom error types, exam countdown, dark and light themes
- ZIP backup and restore

## Install on Android

1. Open the app link in Chrome.
2. Open the Chrome menu and tap **Install app** or **Add to Home screen**.
3. Open it once while online before using it offline.

## Your data

Data is stored only in your browser. Clearing site data erases it, so back up regularly from **Settings** and keep a copy off your phone.

## Development

Built with Vite, React, TypeScript, Tailwind CSS, Dexie and JSZip. Requires Node 22.

    npm install
    npm run dev
    npm test
    npm run build

Pushing to `main` builds and deploys to GitHub Pages through GitHub Actions.

## Status

Early version. Automated tests cover core logic and backup file validation, not the screens or database. Test backup and restore with sample data before relying on it.

## Known limitations

- Subjects can be added and renamed, but not deleted.
- No sync between devices.
