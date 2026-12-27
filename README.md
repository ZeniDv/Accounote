# CPA Logbook V1.1

Offline-first CPALE study log. Upload every file to the top level of the repo. Keep `.github/workflows/deploy.yml`; Pages source is GitHub Actions.

## Install on Android
Open the Pages link in Chrome, menu, Install app. Open it once online before using airplane mode.

## Run on a computer
Node 22: `npm install`, `npm run dev`. Check with `npm test` and `npm run build`.

## Backup and restore
Settings (gear icon). Download backup makes a ZIP. Restore checks the file, offers a safety backup, then replaces all data.

## Features
Six editable subjects and topics, quick capture, accounting toolbar, screenshots, search and filters, ten-question concept notes, learning gaps, spaced review, practice, progress, error types, exam countdown, themes, backup.

## Test status
Automated: dates, scheduling, search, practice summary, autosave, image sizing, backup validation and round trip.
NOT tested by the author: any screen, the database, image compression, restore into the database, offline use, installation, updates, phone or desktop layout, migrations.

## Phone checklist (use dummy data)
1. Add a topic and a problem with a screenshot; close and reopen the app.
2. Review it: solution stays hidden until revealed.
3. Run practice, skip one question, check accuracy.
4. Add a concept and a learning gap; reopen and check they saved.
5. Download a backup, add a junk problem, restore: junk is gone, screenshot is back.
6. Airplane mode: repeat steps 1 and 2.

## Known limitations
Subjects can be added and renamed, not deleted. Weekly and monthly charts count reviews and practice ratings, not first entries. Only database version 1 exists, so no migration has been run. No sync.
