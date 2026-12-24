# Fair Costing upgrades - 24 Dec 2026

Status: built and tested on this PC. NOT pushed, NOT deployed, database migration NOT applied.
Item 10 (Plain QR) was not wanted and was not built.

## Order to go live (after "I approve this push and this deploy")
1. Apply `server/fair-migrations/2026-12-24-fair-upgrades.sql` (new photo columns, 2 new tables, `fc_ping()`, label columns, weekly + 10-minute cron jobs, `cron_key` made inside the database).
2. Deploy `faircosting-api` (from `server/faircosting-api.index.ts`).
3. `git pull --rebase`, `git push` (gate runs by itself).
4. On the office PC: `fair-sync.ps1 -Reschedule` so it uses the new script.
The deploy needs the migration first (the function reads the new columns).

## What each item does and how to test it
Tests: `node server/test-fair-upgrades.mjs` (56 server checks), `node server/test-fair-upgrades-page.mjs` (43 page checks in real Edge), plus the old `test-fair-costing-types` (98) and `-drafts` (64), all passing.

| # | What it does | How to test |
|---|---|---|
| 1 | Dashboard health bar: Rugs Connect and Folder sync, green under 10 min, yellow 10-15, red over, last error text, admin "Check now" | Open Dashboard; stop the sync task and watch the dot turn red |
| 2 | `fair-sync.ps1` sends the list of files (name, size, time) when it changes (or hourly). Photos no longer in the folder are only hidden (admin sees them in the gallery with Restore). Same name with new size/time is sent again as a new version; the old stays as history. Nothing is sent unless the scan finished, every lot folder seen last time exists and the count is not under half of last time (server checks the same). Reappearing files are restored by themselves. | Move a photo out of a lot folder, wait 2-4 min: it disappears from the gallery, admin sees it under "Hidden photos" |
| 3 | Admin red banner; one bell message (`rz_notify`, which the WhatsApp relay reads) when Rugs Connect or the sync is silent over 30 min, one "recovered" message. A 10-minute cron also runs the Rugs Connect check, so it no longer depends on the office PC | Stop the sync PC for 31 min |
| 4 | Sunday 03:30 IST job checks every photo and shade card in Drive, results in `fc_health_checks`, "Broken files" box with Re-check and "Check all now". Nothing is deleted. Unfinished runs continue on the 10-minute cron | Dashboard, Broken files, Check all now |
| 5 | The SQL already refused saves on a locked costing. Now the server also refuses reopening it unless the person is an admin and gives a reason (10+ letters); logged as "Reopened after finalising" with the reason | Articles, Reopen on a locked price |
| 6 | Every save stores a version (newest 50 kept). Costing, History shows who/when and old -> new per field. Admin "Restore this version" makes a new version and never deletes | Save twice, open History |
| 7 | Four values show an orange "Not confirmed" tag in the costing, print and Excel until an admin clicks "Mark confirmed" (logged in `fc_settings.conf_log`). No number is changed | Open a costing with Rs 86 or 35% overhead |
| 8 | Page asks `fc_ping()` fingerprint every 60 s, loads the full list only if it changed, pauses on a hidden tab. Supabase compresses (gzip/brotli) responses by itself. Before: 72 to 1150 faircosting-api calls per hour across all users (23-24 Dec logs). After: must be measured once deployed (expect about one tiny call per minute per open tab, a full list only on a change) | Compare `query_logs` per hour after a day |
| 9 | Rugs Connect currently uses the signed-in user. The scheduled check sends the saved ETag and stops on "304 not changed" (skipped when our own article list changed). A short or empty answer never clears `fc_rc` (also fixed in the key path). Admin action `rcProbe` tests, server side, whether filter parameters (`updated_since`, product code) exist and returns only yes/no | **Not verified**: needs the deployed function; run `rcProbe` once and decide |
| 11 | Labels, History: every print (who, when, size, look), filter by article, "Reprint exactly this set" loads size, look, paper, fields, remarks and ticks only that set, then opens the print window | Print once, open History |
| 12 | The scan page returns only name, description, technique, material, colour, size, weight and the photo; an empty field shows "-". The real field names in the stored Rugs Connect sample (`product_id`, `production_technique`, `material`, `color`, `size`, `weight`, `description`, `name`) already matched the mapping; nothing needed renaming. The article number is no longer sent (it was an 8th field). Admin action `scanCheck` checks 5 live products server side | **5-product live check not run yet** (needs the deployed function); only 1 sample product was compared |
| 13 | "Missing items" tab: chips with counts (not in Rugs Connect, no shade card, no price, no size, no costing started), click opens the article, Excel export | Open the tab |
| 14 | Costing: "Save as PDF" (opens the print dialog with the file name set; choose Save as PDF there), "Excel" (formulas kept, Not confirmed note). Dashboard: "Lot summary (Excel)", one row per article; cost columns only for people with cost access | Click each |
| 15 | The `state` answer is stripped of cost fields on the server for people without cost access; costing, versions, restore and lot-summary actions sit behind the existing cost check | `test-fair-upgrades.mjs` (money fields) |

## Not done, or not fully proven
- Nothing was run against the live database, Rugs Connect or the office PC. The PowerShell script parses but was not run on the office PC.
- Item 9: the option actually used is "ETag / unchanged" because the filter parameters are not known yet.
- Item 12: only one stored sample product could be compared; `scanCheck` does the 5-product check after deploy.
- Item 14 PDF is produced through the browser's print dialog (no PDF library in the page).
- Item 8 "after" numbers need a day of live traffic.
- Item 3 sends through `rz_notify` (Workspace bell); whether it also reaches WhatsApp depends on the existing relay.
- Item 2: photos uploaded by hand (not from the folder) are never hidden by the sync.
