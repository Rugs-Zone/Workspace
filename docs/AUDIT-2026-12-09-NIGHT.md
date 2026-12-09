# Rugs Email - real-user audit, 9 Dec 2026 night

How it was done: I acted as a Team Pulse user on the newest build (2026-12-09-28, the .exe look applied, 1920x1080, test mail, server answers faked). I also read the work log of the last 20 days (PROGRESS.md) to find the problems that keep coming back. The live office server could not be reached from here, so live data (who owns what) was not checked.

## A. What staff feel (worst first)

| # | Problem | Seen how | Why it happens |
|---|---|---|---|
| 1 | **Send asks 3 times.** A normal reply (buyer in To, 4 colleagues in Cc, "please find...") stopped 3 times before it went: a pop-up "It goes to both company and outside addresses", then a yellow box "Before it goes out - you wrote about an attachment", then the same pop-up again. | Tested: 2 pop-ups + 1 box, then sent. | Two separate send checks were added (28 Nov box, 4 Dec pop-up) and both run. Team Pulse mail almost always has buyer + colleagues, and "please find / attached" is in most mails, so it fires nearly every time. |
| 2 | **"Mail is not coming to me."** A member does not see a mail nobody owns yet. | From the complaint; code read. | A mail with no owner is hidden from members when the team is "manager first" (Admin setting `mgr_first_boxes`), and a mail owned by a colleague is hidden by rule R3. Auto-routing (buyer list, usual handler, alias) gives mail to Jatin/Ashish, so the others never see it. Nothing on screen says "there is mail you can't see". |
| 3 | **Clicking a row can do an action.** I clicked the middle of a mail row and got "Marked unread" instead of the mail opening. | Tested. | The hover buttons (unread, pin, done, flag, forward, archive, delete) sit over the subject in the middle of the row. |
| 4 | **The compose window is crowded.** Before the text box there are 4 rows of buttons: options, AI line, my new row (Address book, Check names, Date, Voting, Translate, Dictate, Confidential, Theme, After sending), formatting. Word count says 148 words for a 12-word mail (it counts the signature). | Screenshot `audit-compose.png`. | Features added one by one, each with its own row. |
| 5 | **Same problems come back.** In the last 20 days the log mentions Sent-folder problems 38 times, send failing / "Not sent" 21, "Click to read / no text" 18, pop-ups and cards 22, speed / memory 44. **29 changes are marked "not live-tested".** | Work log count. | Fixes are added as new layers on top of old ones instead of replacing them (see C). |

## B. What is good (keep)
- Sending is instant and the "Mail has been sent" pop-up after it is liked.
- Mail is saved on each PC by the .exe (offline copy).
- Outlook look: rows 71 px, ribbon groups, status bar, folder menus, follow up, categories.
- Owner / Done / Needs owner / Promises - the things Outlook does not have.

## C. Under the hood (why fixes keep breaking)
- The app's core functions are wrapped again and again by later patches: `render` 51 times, `compose` 27, `rowHTML` 26, `listRows` 20, `cmOpen` 9, `seeMine` 7. A new fix often fights an old one (example: the two send checks).
- 87 `<script>` blocks and 38 repeating timers in one 1.07 MB file. Several timers run every 0.7-0.8 s (ribbon groups, status bar, Prev/Next, Folder tab). On old PCs (Jatin's i3) every timer costs.
- Almost nothing is clicked through by a person before it goes live.

## D. Fix plan for tonight (in this order)
1. **Send = one click.** Remove both send checks (pop-up and yellow box). Nothing is asked; the mail goes; the "Mail has been sent" pop-up stays. (Only a real error, like no To address, still stops it.)
2. **Row click opens the mail.** Hover buttons move to the right edge only, small, and never cover the subject.
3. **Compose tidy.** My extra row becomes one "Tools" drop-down; word count counts only your own words.
4. **Visibility.** Needs Priyanshu's choice (see question): which mail a member must always see.
5. **Fewer timers.** Join the 0.7-0.8 s timers I added today into one 2 s timer.
6. Re-run the real-user test after each fix (`server/audit-real-user.mjs`), plus check-scripts and the smoke test.

## E. Rules for the future (stop the repeats)
- Before adding, search for an older layer doing the same job and replace it.
- Every change gets one real-user check (the script above) before push.
- A short tester list for Priyanshu / a tester per push: send a reply with Cc, open 3 mails, search, Sent folder, as a member and as a manager.

## F. Done tonight (build 2026-12-09-29, on branch outlook-wip-2026-12-09, not live yet)
- 1 Send = one click: both send checks off. Re-test: 0 pop-ups, 0 yellow boxes, sent on the first click; the "Mail has been sent" pop-up stays.
- 2 Row hover buttons: small, top line only (over the time). Re-test: clicking the middle of a row opens the mail.
- 3 Compose: my extra row is behind one "Tools" button; word count counts only your own words (no signature / quoted mail).
- 5 Timers: today's 0.7-0.8 s timers now run every 1.5 s and skip when the window is hidden.
- 4 Visibility: waiting for Priyanshu's choice.
