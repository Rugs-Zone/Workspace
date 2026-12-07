# PROGRESS — Production Planning (PPC) dashboard for Jet66

Last updated: 06-Dec-2026

## Start a new chat with this
Project: Jet 66 — Production Planning (PPC) dashboard for the Jet66 ERP.
I'm a beginner: explain simply, give a one-line status after file work, no code in chat.
Follow the project docs "Rules Guide" and "MD FILE".
Main file: `C:\Users\team3pr1\Desktop\Workspace\modules\Production Planning\production-planning-jet66-full.html`
Stage it first, edit with Grep + Edit only (the file is large), save back to the same path.

## What the file is
- My Rugs Zone PPC dashboard copied 1:1 (every card, tab and click).
- The original engine (Code.gs) runs on Jet66 data through a "Jet66 bridge" script inside the file.
- Looks like a Jet66 module: indigo #4f46e5, system font 13.5px, no own header or refresh button, one page scroll.

## Datasets (12, all "ready" in the Jet66 data check, none cut)
| Key | Tool | Args | Rows |
|---|---|---|---|
| tna | tna_tracker | {} | ~2,033 |
| jpo | document_lines | club_jpo, from 2026-04-01, approved | ~4,541 |
| jpo_p | document_lines | club_jpo, from 2026-04-01, partial_grn | ~2,861 |
| mpo | document_lines | club_mpo, from 2026-04-01, approved | ~2,060 |
| mpo_p1 | document_lines | club_mpo, 2026-04-01 to 07-31, partial_grn | ~3,447 |
| mpo_p2 | document_lines | club_mpo, from 2026-08-01, partial_grn | ~2,217 |
| pp | document_lines | production_order, from 2026-04-01 (all statuses) | ~3,888 |
| items | item_master | search "-30" | ~4,024 |
| items_itm | item_master | search "ITM-0" | ~138 |
| items_rug25 | item_master | search "RUG25-" | ~1,247 |
| items_car25 | item_master | search "CAR25-" | ~1,119 |
| items_cus25 | item_master | search "CUS25-" | ~2,281 |

Each dataset is cut at 5,000 rows, so keep every one under that.

## Rules in the bridge
- Left out: SO status draft / shipped / short closed / cancelled, TNA hold or closed, SKUs shipped in full.
- Status: "Not Shipped", "Partly Shipped (x of y)" or "Shipped", from Jet66 shipped qty.
- Stage: Jet66 current stage; when it is empty and all stages are done, the Stage column shows "Completed".
- Job-work PO lines go to their own SKU (item_code). Material lines (fabric, yarn) stay as their own row. Only uncoded lines are split across the order's SKUs.
- PO rows carry the SKU's merchandiser, so Supplier / PO No / Job Type show.
- Dept per SKU: first non-finishing production-order process, then product type (Jacquard, Knitting, Tufting…), then any process.
- Bal to Issue never below 0.
- Long lists (suppliers, PO numbers): first 2 + "+N more".

## Editing and photos
- "✎ Edit" next to each SKU and "Add / update in Jet66" button: open Jet66 forms in a pop-up (jet66.openForm).
- SKU photos: from item_master.thumbs. ~950 of ~1,169 open SKUs come from the preloaded item lists; the other ~200 are fetched in the background (3 at a time) when the page opens. Click a photo to enlarge.
- Jet66 data check shows the warning "jet66.call inside a loop" because of that background fetching. It is only a warning.

## Not possible with Jet66 data (cards show 0)
Capacity, PP meeting (so "PP Not Requested" = all SKUs), role assignments, overrides, production log, factory master, shipping & booking, POSheet, BOM.

## Open items
1. Check more real orders against the dashboard and fix any wrong columns.
2. Hide or show "—" for PP Not Requested / PP Pending (no data in Jet66).
3. Map Jet66 process names to my old department names (I'll send the list).
4. If opening feels slow, drop the smaller photo lists.
