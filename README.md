# CPA Logbook — Batches 1 and 2

## Status
Working in code: six default subjects, database (version 1), navigation, due badge, theme toggle, update prompt, PWA config.
Batch 2 adds services in src/services and src/lib (no screens yet).
Not built yet: problem entry screens, review, progress, backup. **Do not rely on it for real study data until backup exists (Batch 5).**

## Deploy from an Android phone (no computer)
1. In Chrome, create a public GitHub repository with a README. (Free GitHub Pages needs public. Your code is public; study data stays on your phone.)
2. Repo Settings > Pages > Source: **GitHub Actions**.
3. Repo > Code > Codespaces > create one (uses your free monthly allowance). Turn on "Desktop site" if cramped.
4. Upload the ZIP (long-press the file list > Upload), then in the terminal:
   `unzip -o cpa-logbook-batch2.zip && rm cpa-logbook-batch2.zip && git add -A && git commit -m "Batch 2" && git push`
5. Open the Actions tab. A green check means tests and build passed. A red cross: copy the error log and send it back.
6. Open the Pages link, then Chrome menu > Add to Home screen / Install app.

## On a computer (optional)
`npm install`, `npm test`, `npm run build`, `npm run preview`. Node 22. Installing needs HTTPS (localhost also works).

## Manual checks after deploying
Six subjects show; all four tabs open; theme survives restart; app opens in airplane mode.

## Files
Config: package.json, tsconfig.json, vite.config.ts, tailwind.config.js, postcss.config.js
App: index.html, src/{main,App}.tsx, src/index.css, src/types.ts
Data: src/db/{db,seed}.ts, src/lib/{dates,id,useLive}.ts
Other: tests/foundation.test.ts, .github/workflows/deploy.yml, public/icon-*.png

## Agreed rules (for Batch 2)
- Capture offers Unattempted (default), Incorrect, Correct on my own, Correct with help (Learning, streak 0, due tomorrow).
- First independent success schedules 1 day, then 3, 7, 14, 30. A correct initial entry is that first success.
- Assisted resets the streak; a Mastered problem drops to Learning.
- Same-day retry after a miss is recorded but does not count toward mastery.
- Early correct practice counts for accuracy only; wrong or assisted still applies.
- A correct same-day retry moves the problem to tomorrow, with no streak.
