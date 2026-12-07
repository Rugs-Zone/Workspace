# Production Planning on Jet66: where each card gets its data

File: `production-planning-jet66-full.html`. Same page, engine and cards as the Rugs Zone PPC page. Only the data source changed: Google Sheets → Jet66 (through the "Jet66 bridge" script inside the file).

## Jet66 datasets (jet66-data block)

| Key | Jet66 tool | Args | Feeds the sheet tab |
|---|---|---|---|
| tna | tna_tracker | all, with stages | MasterData_Live |
| jpo | document_lines | club_jpo, from 2026-04-01, approved | PO_RM (outsourced job work) |
| jpo_p | document_lines | club_jpo, from 2026-04-01, partial_grn | PO_RM |
| mpo | document_lines | club_mpo, from 2026-04-01, approved | Purchase pending |
| mpo_p1 / mpo_p2 | document_lines | club_mpo partial_grn, Apr–Jul / Aug on | Purchase pending |
| pp | document_lines | production_order, from 2026-04-01 (closed/completed/cancelled filtered in JS) | vPoInternal2 (in-house) + Dept |
| items, items_itm, items_rug25, items_car25, items_cus25 | item_master | search -30 / ITM-0 / RUG25- / CAR25- / CUS25- | SKU photos + SKU size (to tie production orders to SKUs) |

Each dataset is cut at 5,000 rows — keep each under that.

## What is left out

- Orders that are draft, shipped, short closed or cancelled; SKUs shipped in full.
- SKUs on Hold or Closed in the TNA tracker.

## Column mapping (Jet66 field → sheet column)

**MasterData_Live (tna_tracker)**
- so_number → IO No · sku → SKU No · customer → Buyer
- merchandiser → Merchant / Concern Production Merchant / Overall Accountability
- qty → QTY · shipped → Sold Qty / Shipped Qty
- current_stage → Current Stage ("Completed" when every TNA stage is done)
- colour → Auto Status (purple→Purple, orange→Yellow, regular→Green)
- ex_factory → Ship Date · delivery → Delivery Date
- ex_factory_passed → Order Overdue (Final) = OVERDUE and "Jet66 Ex-Factory Passed" = Y/N. The engine uses this flag for "late" (Jet66's Red), not its own date check.
- stages[X] plan/actual dates → "<Stage> Start/Finish Planned/Actual" (Weaving → Weaving/Tufting/Knitting, Latex → Latexing, Yarn → Natural Yarn, Fabric → Natural Fabric)
- Recovery Date / Risk Owner = committed_for / committed_by of the stage the SKU is at now (falls back to the first stage with a commitment)
- Dept = the SKU's first open production-order process that is not a finishing step; else guessed from the job-work PO description; else UNASSIGNED

**PO_RM (club_jpo)**
- doc_number → PoNo · party → Vendor/Supplier · so_ref → IO No
- A line with an item_code stays on that SKU (or material); only uncoded lines are split over the order's SKUs by order qty.
- qty / jw_rcvd → Qty / Rcvd
- rm_qty → Qty Issue Req
- Qty Issue = rm_iss − rm_ret (rm_adj is material used against receipts — not added)
- Bal to Issue = max(0, Req − Issue)
- ItemStage guessed from words in party + description (stitch, latex, dye, jacquard …)

**Purchase pending (club_mpo)**
- Open lines where qty > received_qty
- doc_number → PoNo · party → Vendor · so_ref → IO No (blank for STOCK)
- Item = item_code · Title = item name (text after " — ")

**vPoInternal2 (production_order)**
- party → ItemStage / Vendor · qty / produced → Qty / Rcvd
- SKU = item_code, else same description on a job-work PO, else the order's one SKU with the same Size, else the order's only SKU

## Overview banner (Jet66)

- 🟣 Purple · stage late = TNA colour purple (a stage date missed)
- 🔴 Red · Ex-Factory passed = Jet66 ex_factory_passed, not shipped
- Big "late" number = Purple or Red (a SKU in both counts once). Open SKUs only, so lower than the tracker's "All" tiles (those include Hold and Closed).

## Not in Jet66 (cards stay at 0)

Role Assignments · Capacity Settings / Alerts · Manual_Status_Overrides · Merchant_Source_Fields (PP meeting, plans) · BACKEND_PRODUCTION_LOG · Field_Production_Log / Factory_Master · Order Shipping & Booking · POSheet · BackdataBOM / BOM_NOT_OK · Raw Data

Save buttons show a read-only message; edits go through "✎ Edit" / "Add / update in Jet66" (Jet66 forms in a pop-up).
