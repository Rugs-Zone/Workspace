# Rugs Email desktop 1.8.5 (9 Dec 2026) - DRAFT release, not yet published

## What changed (only main.js and offline.js; every other file is byte-for-byte 1.8.4)
- **New mail saved first**: mail of the last 2 days and every new mail goes in a front lane, saved within a minute, even while the person works.
- **Faster old mail**: 4 at a time when the PC is idle, 1 at a time while someone works. It never stops completely (1.8.0-1.8.4 stopped while the app was used, which is why it said 12-35 hours). Newest first.
- **Outlook-style progress** in the status bar: `Saving mail on this PC: 171 of 2,340 · 344 MB of 1.2 GB · about 40 min left`, worked out from the real speed of the last minute.
- **Pictures in mails kept on the PC** (locked like the rest, max 5 MB each, removed after 60 days unseen, removed on sign-out). A picture shown once still shows on weak or no net. Nothing is fetched for mails nobody opened (tracking pictures).
- **Live desktop parts**: the app loads `desk/live.js` from the Workspace site. Desktop-only page fixes go there and reach every PC with a normal push - no new version. Main-process changes (saving, Outbox, PST, tray) still need a new version.

## Tested
- Engine in Node: 15 checks (`server/desk-tests/test-offline-185.js`): order, lanes, 4 idle / 1 busy, never paused, speed back up when idle, MB progress, pictures online/offline/locked, sign-out wipe.
- Real Electron 45.6.1 on Linux: app starts, sign-in page, BOOT runs, live.js loads, a picture is saved and shown with its server off.
- Gate (5 barriers) with the 1.8.5 start-up script; desk test `server/test-desk-185.mjs`.
- Installer built by GitHub Actions on Windows (repo Rugs-Zone/rugs-email-app, workflow "Build Rugs Email for Windows"): same file list and update settings as 1.8.4.
- NOT tested: a signed-in run on a real Windows PC (the mail server cannot be reached from the build machine).

## To publish
1. Open https://github.com/Rugs-Zone/rugs-email-app/releases -> draft **v1.8.5** -> Edit -> **Publish release**.
2. PCs on 1.8.x download it in the background (checked every hour) and install it by themselves after 2 minutes with nobody using the PC and no mail being written.
3. To undo: Edit the release -> set it back to draft and publish 1.8.4 again is NOT possible (PCs never go down a version) - instead fix and publish 1.8.6.
