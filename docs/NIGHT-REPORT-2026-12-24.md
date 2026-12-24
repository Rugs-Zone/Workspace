# Night report, 24 Dec 2026

## Short result
- Fixed and live tonight: 32 bugs (40-49, 66, 69-73, 77, 83, 84, 87-89, 91, 93, 101-103, 105, 107, 109-111). Eight of 40-49 were written before the night plan and pushed tonight.
- Count now: 82 of 112 fixed, 30 open.
- Live: app 2026-12-24-15, office server 2026-12-24-g.
- Every bug had its own test and a full test run; no new failure was left, and the gate passed before every push. About 42 older tests still fail, as before.
- Tests use fake mail and a fake database. Nothing was checked against real Gmail or the real database.

## Check this morning
1. Forward as attachment, and "Save this mail as a file", on a real mail with a file (83, 84).
2. Send a mail with an attachment and open it from Sent; open one small CSV or text attachment (89, 93).
3. Reply to an older mail in a long conversation, and a quick reply (42, 44).
4. Open a conversation where a colleague wrote to the mailbox: it should not count as our reply (71).
5. Staff may need Ctrl+F5 once.
6. Still open from before: try a search with from:someone and in:YourFolder.
7. Urgent, from earlier: the notes in this public repository show that one staff password is very simple and that passwords are stored as plain text. Have that password changed.

## Choices I made that you may want to change
- 43: pictures are removed for light-living.com only above 90 pictures plus files.
- 70: a mail up to 10 minutes older than the Done click still reopens the conversation.
- 71, 88, 93: apply to mail read or updated from now on, not to what is already stored.
- 91: only a completely empty answer is refused. A stricter size check broke an older test.

## Skipped or not done
- 21, 22, 23: skipped as you asked (21 is listed below).
- 38, 76: skipped as you asked. 76 needs a design: after Gmail's history expires, someone must decide how far back to compare and which side wins.
- 36, 37, 61, 75, 86, 104: the desktop app's source (offline.js) is not on this PC; they need a desktop release.
- 95: needs your decision. A full fix opens company Drive files to people outside the company.
- Not reached: 63, 64, 65, 67, 68, 78, 85, 90, 92, 94, 96-100, 106, 108, 112.

## Good to know
- This report and the "pushed" marks in PROGRESS.md are not pushed. They would become public with the next push.
- Problems on the way, all corrected before anything was pushed: one patch for bug 66 broke the app's script (caught by its test); my test runner did not copy mail-v2.js (fixed).
- Rollback: run the newest batch first and go back only as far as you need.

## Pushed
### Batch 8 (08:02 IST): bug 105, app 2026-12-24-15
Rollback trial: passed (back to app 2026-12-24-14; gate passed).

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=dbb2103 --staged --worktree -- mail-app.html mail-version.txt server/patch-video-close-105.js server/test-video-close-105.mjs 
git commit -m "Roll back bug 105"
git push
```

### Batch 7 (07:52 IST): bug 93, office server 2026-12-24-g
Rollback trial: passed (back to server 2026-12-24-f; gate passed). Run batch 8 first.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=a297ced --staged --worktree -- server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-small-att-93.js server/test-small-att-93.mjs 
git commit -m "Roll back bug 93"
git push
```

### Batch 6 (07:40 IST): bugs 70, 110, 111, app 2026-12-24-14, office server 2026-12-24-f
Rollback trial: passed (back to app 2026-12-24-12, server 2026-12-24-e; gate passed). Run batches 8 and 7 first.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=a31e127 --staged --worktree -- mail-app.html mail-v2.js mail-version.txt server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-long-text-111.js server/patch-old-reopen-70.js server/patch-open-drive-110.js server/test-long-text-111.mjs server/test-old-reopen-70.mjs server/test-open-drive-110.mjs 
git commit -m "Roll back bugs 70, 110, 111"
git push
```

### Batch 5 (07:09 IST): bugs 88, 101, 107, 71, app 2026-12-24-12, office server 2026-12-24-e
Rollback trial on a copy: passed (back to app 2026-12-24-10, server 2026-12-24-c; gate passed). Run this before the batch 4 rollback.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=5f941eb --staged --worktree -- mail-app.html mail-version.txt server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-att-not-body-88.js server/patch-colleague-reply-71.js server/patch-files-more-107.js server/patch-named-pic-101.js server/test-att-not-body-88.mjs server/test-colleague-reply-71.mjs server/test-files-more-107.mjs server/test-named-pic-101.mjs 
git commit -m "Roll back bugs 88, 101, 107, 71"
git push
```

### Batch 4 (06:31 IST): bugs 69, 66, 103, 77, 102, 109, app 2026-12-24-10 (office server unchanged, 2026-12-24-c)
Rollback trial on a copy: passed (back to app 2026-12-24-4; gate passed). Run this before the batch 3 rollback.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=3eec468 --staged --worktree -- mail-app.html mail-version.txt server/patch-eml-cut-102.js server/patch-enc-name-109.js server/patch-folder-updated-66.js server/patch-last-check-77.js server/patch-odd-pic-103.js server/patch-owner-change-69.js server/test-eml-cut-102.mjs server/test-enc-name-109.mjs server/test-folder-updated-66.mjs server/test-last-check-77.mjs server/test-odd-pic-103.mjs server/test-owner-change-69.mjs 
git commit -m "Roll back bugs 69, 66, 103, 77, 102, 109"
git push
```

### Batch 3 (05:48 IST): bugs 89, 91, 72, 87, 73, app 2026-12-24-4, office server 2026-12-24-c
Rollback trial on a copy: passed (back to app 2026-12-24-1, server 2026-12-24-a; gate passed). Run this before the batch 2 rollback.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=8382bdc --staged --worktree -- mail-app.html mail-version.txt server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-empty-dl-91.js server/patch-older-mail-73.js server/patch-sent-att-89.js server/patch-whole-addr-72.js server/patch-zip-names-87.js server/test-empty-dl-91.mjs server/test-older-mail-73.mjs server/test-sent-att-89.mjs server/test-whole-addr-72.mjs server/test-zip-names-87.mjs 
git commit -m "Roll back bugs 89, 91, 72, 87, 73"
git push
```

### Batch 2 (05:07 IST): bugs 83 and 84, app 2026-12-24-1, office server 2026-12-24-a
Rollback trial on a copy: passed (back to app 2026-12-23-18, server 2026-12-23-k; gate passed). Run this before the batch 1 rollback.

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=2fc09c5 --staged --worktree -- mail-app.html mail-version.txt server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-orig-mail-83-84.js server/test-orig-mail-83-84.mjs 
git commit -m "Roll back bugs 83 and 84"
git push
```

### Batch 1 (00:17 IST): bugs 40-49, app 2026-12-23-18, office server 2026-12-23-k
Rollback trial on a copy: passed (back to app 2026-12-23-11, server 2026-12-23-g; gate passed).
Undo newer batches first. In PowerShell, one line at a time:

```powershell
cd C:\Users\Administrator\Desktop\workspace
git pull --rebase
git restore --source=a90a4d8 --staged --worktree -- mail-app.html mail-version.txt server/local-server/rugs-mail-list.bundle.mjs server/local-server/rugs-mail.bundle.mjs server/local-server/version.txt server/patch-default-sig-45.js server/patch-full-promise-48.js server/patch-im-convert-40.js server/patch-im-long-41.js server/patch-lj-pictures-43.js server/patch-quick-clear-44.js server/patch-reply-older-42.js server/patch-sched-list-46.js server/patch-sched-size-47.js server/patch-sending-word-49.js server/test-default-sig-45.mjs server/test-full-promise-48.mjs server/test-im-convert-40.mjs server/test-im-long-41.mjs server/test-lj-pictures-43.mjs server/test-quick-clear-44.mjs server/test-reply-older-42.mjs server/test-sched-list-46-47.mjs server/test-sending-word-49.mjs 
git commit -m "Roll back bugs 40 to 49"
git push
```

## Bug 21: public files (read-only list, nothing changed)
Everything tracked in the Rugs-Zone/Workspace repository is public on GitHub and, except dot folders, on www.rugserp.com. Full list of names: `git ls-files`.

Groups: root pages and files; `.claude/`, `.githooks/`, `Claude outputs/`, `desk/`, `docs/`, `icons/`, `mail2/`, `modules/`, `server/`, `vendor/`, `Sourcewiz Done/` (article spreadsheets), two HTX27 article list spreadsheets in the root.

Must stay reachable without sign-in:
- Live site: index.html, mail.html, mail-app.html, mail-v2.js, mail2.html, mail-version.txt, mail-manifest.json, manifest.json, sw.js, pst.js, help.html, scan.html, unsubscribe.html, privacy.html, birthday-photo.html, courier_dashboard.html, CNAME, .nojekyll, icons/, vendor/, desk/live.js
- Office server self-update, in server/local-server/: version.txt, server.mjs, sbshim.mjs, backup.mjs, mail-watch.mjs, rugs-mail.bundle.mjs, rugs-mail-list.bundle.mjs, rugs-mail-task.bundle.mjs, rugs-mail-switch.bundle.mjs, rugs-mail-cal.bundle.mjs, rugs-mail-push.bundle.mjs

Ways to hide the rest:
1. Private repository, site still on GitHub Pages (needs a paid GitHub plan). Breaks: the office server's self-update until it sends a sign-in token (change and token must be in place first). The site still serves every file in the published set, so publishing must also be limited to the list above.
2. Two repositories: a private one for the work, the public one only for the list above (free). Breaks: today's push, gate and rollback steps need a publish step. Old history stays public unless the public repository is replaced, which breaks existing copies and needs the web address set up again.
3. Stay public and remove the spreadsheets, notes and log files (free, partial). Breaks: nothing on the site or server that I found. The files stay in Git history until the history is rewritten, and rewriting it breaks every existing copy and old commit numbers.

In all cases, anything already public may have been copied.
