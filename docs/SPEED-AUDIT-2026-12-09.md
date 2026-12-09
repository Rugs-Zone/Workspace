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
