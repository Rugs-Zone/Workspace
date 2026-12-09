# Rugs Email audit - 9 Dec 2026 night (real user, desktop 1.8.4 look)

Checked on live build 2026-12-09-34 with the real desktop 1.8.4 start-up script (BOOT + ui.js look) in a headless browser.

## What a real person hits (live -34)
- A1 Send asks 3 times on a normal Team Pulse reply: 2 pop-ups ("goes to both company and outside addresses") + yellow "attachment mentioned" box. Priyanshu: remove all.
- A2 Mail nobody owns was hidden from team members when "manager first" was on. Priyanshu: whole team sees it.
- A3 Clicking the middle of a row did not open the mail (the hover buttons covered it).
- A4 The compose window is crowded with extra buttons.
- A5 The same problems keep coming back: Sent (38 fixes), send failing (21), "Click to read" (18), pop-ups (22), speed/memory (44); 29 builds marked "not live-tested".

## Fixed in build 2026-12-09-35
- Send = one click, no question; the "Mail has been sent" pop-up after it is kept.
- Unowned mail seen by the whole team.
- Row click opens the mail; hover buttons small on the top line.
- Compose extras behind one "Tools" button; word count counts only your own words.
- Ribbon/status timers slowed (1.5 s) and paused when the window is hidden.

## Stops it coming back: THE GATE (`node server/gate.mjs`)
5 barriers, about 10 seconds, required before every push (see CLAUDE.md):
B1 build, B2 smoke, B3 real user in the 1.8.4 look, B4 weight limits, B5 PROGRESS record.
On live -34 it fails B3 (row click, 3-question send) - so these two bugs cannot ship again.

## Still open
- The list jumps about 54 px a second after start-up (a bar appears late).
- "Dear name" visibility case: needs a correct example from Priyanshu.
- 51 render wrappers / 27 compose wrappers: merge into one layer later.
