# Rugs Email speed audit - 9 Dec 2026

Complaint: on slow, old office PCs, letters appear late while typing in the search box and in a mail; people want to read another mail while writing one.

## Measured (headless Chrome, CPU slowed 6x to act like an old PC, 1,500 conversations, the new-mail check redrawing every 4 s)

| | before (2026-12-09-7) | after (2026-12-09-8) |
|---|---|---|
| Search box: freezes while typing | 3 (worst 427 ms) | none while typing; one redraw after the pause (results ~1 s after the last key) |
| Mail body: freezes while typing | 4 (worst 647 ms) | 0 |
| Subject: freezes while typing | 1 (360 ms) | 0 |

Cause: every redraw of the mail list (search, background check for new mail) takes 0.4-1 s on a slow PC and blocks the keyboard. Most of it is drawing the list (`renderList`, `listRows`, `seeMine`) and the folder pane.

## Done
- R52: no list redraw while a person is typing; it waits for a pause (450 ms, or twice the last redraw time on a slow PC, max 1.5 s).
- R53: Minimise button on New mail / Reply / Forward.
- R51: read / unread per person (asked at the same time).
- Already in place: slow-PC mode (4 cores or 4 GB or less: new-mail check every 30 s, no blur effects), off-screen rows not laid out, 250 MB memory rule.

## Still worth doing (not done)
- Make the list redraw itself cheaper (only redraw rows that changed). Biggest remaining cost; a larger change.
- Windows 7 / 8 PCs: the desktop app (Electron 45) needs Windows 10 or newer, and Chrome/Edge stopped updating on Windows 7/8 in 2023. Those PCs should use Windows 10, or the browser they have.
- 4 GB RAM PCs: keep only one Rugs Email tab or window open.

## Round 2 (build 2026-12-09-12): clicks on a slow PC (CPU 6x slower, 1,500 conversations)

| action | before | after |
|---|---|---|
| open an unread mail | 840-1,140 ms | 490-720 ms |
| open a read mail | 436 ms | 166 ms |
| search result after the pause | 1,084 ms | ~540 ms |
| clear search | 806 ms | 390 ms |
| new mail arrives | 942 ms | 514 ms |

What changed: (1) R54 - unchanged list rows are kept, hover buttons are added only when needed (list HTML 571 KB -> 174 KB); (2) Focused/Other no longer reads browser storage and scans mail text for every mail on every redraw (cached per mail). A test proves the kept-row list is identical to a full rebuild in 18 situations (open, chips, Focused/Other, search, Sent, new mail, unread, flag, done, delete, scroll for more).

Left: the remaining time is spread over many small checks (who may see a mail, folder counts, the reading pane). Next step if still needed: remember "who may see this mail" between redraws.

## Person 4's laptop (9 Dec)
i3-6006U (2 cores / 4 threads, 2.0 GHz, 2015), 12 GB RAM, Intel graphics with 128 MB, 1.36 TB disk (very likely a spinning hard disk).
- RAM is fine. The app already runs in "slow PC" mode on this CPU (4 threads or fewer).
- My tests used a CPU 6x slower than a modern one, which is slower than this i3, so Person 4 should see clicks of about 0.3-0.5 s.
- The hard disk is the weak part: the desktop app saving a year of mail on the PC ("Saving mail on this PC ... 60 h") keeps it busy. Desktop 1.8.0 pauses that saving while the person is using the app and carries on after 1 minute idle.
- Best hardware fix: a 256-512 GB SSD (about Rs 2,000-3,000) - usually the biggest speed-up for a laptop like this.
