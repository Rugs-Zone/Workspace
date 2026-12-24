Fair Costing upgrades - paste everything below into the terminal Claude (Workspace folder).

You are working in the Rugs Zone Workspace repo, module Fair Costing (modules/fair-costing.html, server/faircosting-api.index.ts, server/fair-sync/fair-sync.ps1, Supabase project asbgfjngxsabnnzgxugu, tables fc_*).
Follow CLAUDE.md. Never open index.html whole. Never ask for or print any key or password. Do NOT add or change costings or article data; only build features. For every screen change use the frontend-design, dataink, ui-consistency and break-ui skills; look premium, not festive.
Work in small steps, one commit per item. Use only the Supabase CLI to deploy and for migrations (small SQL files in a migrations folder, never printed in chat). After each item: node server/patch-faircosting-module.js, node server/check-scripts.js, and a test for that item. Add one PROGRESS.md line (max 300 characters) per item. Reply to me with one short line per item.
Do NOT push or deploy until I type "I approve this push and this deploy". Then: list unpushed commits, run node server/gate.mjs, git pull --rebase, git push, deploy faircosting-api.

Build these 14 items (item 10 "Plain QR" is NOT wanted):

RELIABILITY
1. Sync health bar on the dashboard: "Rugs Connect last checked X min ago" (rc_last) and "Folder sync last ran X min ago" (sync_last). Green under 10 min, yellow 10-15, red over 15, with the last error text if any. Admins see a "Check now" button next to the Rugs Connect line.
2. Folder sync with deletions and replacements, SAFE version:
   - fair-sync.ps1 also sends, per article, the list of file names (and size + last-write time) that are in the folder now, in a new action (add-only key still; no new powers beyond marking).
   - Server: a photo whose file is no longer in the folder gets state "removed in folder" (column on fc_photos, never deleted, hidden in the gallery but restorable by an admin button "Restore"). A same-name file with changed size or time is re-uploaded as a new version and replaces the shown photo; the old one stays in history.
   - Only act when the whole share was readable (script checks Root and every lot folder exist and the scan finished without errors, and the file count is not below 50% of the last run; otherwise it sends nothing and logs why).
3. Alert when sync stops: if sync_last is older than 30 min, or rc_last older than 30 min while connected, show a red banner to admins in the module. Also send one Rugs Zone task or WhatsApp message to the admins (use the existing task/WhatsApp mechanism of the Workspace; once per outage, not every minute) and one "recovered" message.
4. Weekly photo check: a scheduled job (pg_cron + edge function, Sundays) that confirms every fc_photos and card file in Google Drive still opens, stores the result in a table fc_health_checks, shows "Broken files" list on the dashboard with a "Re-check" button. Do not delete anything.

SAFETY AND DATA
5. Lock a finalised costing: after Finalise, all edits are refused by the SERVER (not only hidden in the page). "Reopen" needs admin + a written reason, and logs who/when/why in fc_log.
6. Version history per costing: every save stores a snapshot (table fc_costing_versions: id, costing id, saved_by, at, json). A "History" panel lists versions with who/when and a field-by-field difference (old value -> new value), and "Restore this version" (admin; creates a new version, never deletes). Keep the last 50 per costing.
7. Unconfirmed values: add a setting list of "needs confirmation" items (Rs 86 rate, 35% overhead, RATE LIST-2025, forwarding rate for poufs/seatpads/swatches). Show an orange "Not confirmed" tag wherever such a value is used in a costing, and on Print/PDF. An admin can tick "Confirmed" (logged) and the tag goes away. Do not change any number.

SPEED AND COST
8. Cut refresh traffic: the 60-second refresh only fetches rows changed since the last refresh (updated_at / max id), pauses when the tab is hidden, and uses gzip. Goal: calls per hour from 300-1000 down to under 100 per open tab. Measure before/after with the faircosting-api logs and report the numbers.
9. Faster Rugs Connect check: first test whether the Rugs Connect public API supports filtering by product codes or a "changed since" parameter (test with the stored key/sign-in on the server only; do not print anything secret). If yes, fetch only our article codes / changed products. If not, keep the full list but only when the response ETag / count changed. Never clear fc_rc on a short or empty answer. Report which option you used.

LABELS
11. Label history: a "History" view in the Labels tab listing every print from fc_label_prints (who, when, size, look, articles) with "Reprint exactly this set" (same articles, size, look, theme) and a filter by article.
12. Check the scan page against real data: call the server scan action for 5 real Rugs Connect product ids (server side only), compare the field names scan.html needs (photo, name, description, technique, material, colour, size, weight) with what the list really returns, fix the field mapping, and show "-" for empty fields instead of blank. Only these 7 fields may ever be public.

DAILY USE
13. "Missing items" screen: one list of active articles with any of: not in Rugs Connect, no shade card, no price, no size, no costing started. Filter chips per reason, counts on each chip, click opens the article, export the list to Excel.
14. Export: costing sheet to PDF (A4, uses the existing Print layout) and Excel (.xlsx, with formulas kept where the page uses sums), and a lot summary Excel (one row per article: number, type, photos, shade card, Rugs Connect yes/no, total cost INR/USD, status). Respect item 15 (no costs for non-cost users).
15. Roles: use the existing cost flag / admin flag. Non-cost users never receive cost, rate, margin or price fields from the SERVER (strip them in the faircosting-api response), not just hide them in the page. Add a short test that a non-cost user's "state" and "costing" responses contain no money fields.

Finish with: a summary file docs/FAIR-COSTING-UPGRADES-2026-12-24.md (what each item does, how to test it, anything not done and why), then wait for my approval to push.
