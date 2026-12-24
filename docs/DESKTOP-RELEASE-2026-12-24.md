# Rugs Email desktop 1.8.8 (24 Dec 2026): DRAFT, not published

**Newer: 1.8.9 is committed on this PC, not pushed and not built yet.** It adds: Work offline opens saved mail and files (needs web app 2026-12-24-20). Test and publish 1.8.9 instead of 1.8.8 once its draft exists; the steps below are the same.

**Staff are on 1.8.6** (the newest published release). 1.8.7 was never published, so 1.8.8 brings 1.8.7's changes too.

## What is in 1.8.8
From 1.8.7 (see DESKTOP-1.8.7.md):
- Each attachment is saved once per person, not once per mail. Old saved mail is made smaller after the app opens.
- Saved attachments stop at 15 GB, and nothing more is saved ahead when the drive has under 10 GB free.

New (bugs):
- 36: the Outbox says "sent" only when the server returns a message ID.
- 37: a disk error no longer stops the whole Outbox.
- 38: during the daily WhatsApp lock, waiting mail stays waiting.
- 61: older mail shown offline is from one mailbox, one page at a time.
- 75: loading older mail no longer changes the last-check details.
- 86: the Outlook export includes saved files and says how many are missing.
- 104: saved files are removed with their mail, unless another mail still uses them.

Built by GitHub Actions from tag `v1.8.8`. The installer is not code-signed by this project's build settings.

## Install on ONE PC
1. Open https://github.com/Rugs-Zone/rugs-email-app/releases signed in as an account that can edit the repo (a draft is invisible to everyone else).
2. "Draft: Rugs Email 1.8.8" -> Assets -> download `Rugs-Email-Setup.exe`.
3. Before installing, check the Outbox is empty. Run the file. If Windows warns: More info -> Run anyway.
4. Do not send this file to anyone else. This PC changes its saved mail to the new format.

To put this PC back to 1.8.6: empty the Outbox first, close the app, delete the folder `%APPDATA%\Rugs Email\Mail` (waiting Outbox mail is inside it), install the 1.8.6 setup, sign in again. Mail downloads again.

## Test
For offline tests, disconnect the internet (Wi-Fi off / cable out). Do not use the "Work offline" button: it stops the request before the desktop app can use its saved copy.

**Outbox send**
1. Disconnect. Write a mail to yourself and press Send. It should say it is saved in the Outbox.
2. Connect. Within about a minute a "sent" notice appears.
3. Check Sent and your inbox: exactly one copy. Outbox is empty.

**Outlook export** (needs classic Outlook, and Admin -> Users -> PST ticked for you)
1. Open two or three attachments in the app and wait a minute.
2. Account menu -> Save my mail as Outlook file (PST).
3. The end message says how many attachments are not downloaded. Open the .pst in Outlook: the files you opened are inside.

**Older mail offline**
1. Online: open one mailbox and scroll down until older mail loads. Do the same in a second mailbox if you have one.
2. Disconnect, close and reopen the app, scroll down in the first mailbox.
3. Only that mailbox's mail appears, newest first.

## Publish (later, only when you say so)
1. On the releases page open the draft 1.8.8 -> Edit (pencil).
2. Check the three files are there: `Rugs-Email-Setup.exe`, `Rugs-Email-Setup.exe.blockmap`, `latest.yml`.
3. Leave "Set as a pre-release" unticked, tick "Set as the latest release", press **Publish release**.
4. PCs check every hour, download quietly and install after 2 minutes idle.

## Roll back a published 1.8.8 or 1.8.9
PCs never move to a lower version by themselves. Removing the release does not take 1.8.8 off any PC.

**First, stop the spread:** releases page -> 1.8.8 -> Edit -> tick "Set as a pre-release" -> Update. 1.8.6 is offered again as latest. PCs that already downloaded 1.8.8 still install it.

**Then, to put updated PCs back on the 1.8.7 code**, publish it under a higher number, 1.8.10. PowerShell, one line at a time:

```powershell
cd C:\Users\Administrator\Desktop\rugs-email-app
git pull --rebase
git restore --source=07f4b02 -- offline.js pst.js preload.js
npm version 1.8.10 --no-git-tag-version
git commit -am "1.8.10: back to the 1.8.7 code"
git push
git tag v1.8.10
git push origin v1.8.10
```

Wait for Actions to finish, then publish the 1.8.10 draft as above. Trial on a copy (24 Dec): the syntax check passed and the code matched 1.8.7. The installer build and an update on a PC were not tried.

Going back to the **1.8.6** code is not advised: 1.8.6 cannot read the saved files that 1.8.7 and later write.
