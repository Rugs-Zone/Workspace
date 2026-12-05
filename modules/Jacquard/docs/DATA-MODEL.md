# Data model

## A. From the ERP (read-only) – "MasterData", Jacquard rows only
Rows where `Concern Production Merchant` contains `JACQUARD`. Needed columns:

| Column | Used for |
|---|---|
| IO No, SKU No | order / line key |
| Color, Size, Category | category is normalised: contains POUF→Pouf, CUSHION→Cushion, CARPET or BACKING→Carpet, THROW→Throw, else as is |
| QTY | pieces ordered |
| SQM per Piece, Total SQM Needed, Total SQM Completed | area |
| Weaving/Tufting/Knitting Finish Planned / Actual | **open row = planned date present and actual blank** |
| Concern Production Merchant, Merchant, Buyer | filter and grouping |

## B. Shop-floor tables (were sheet tabs – keep in your own database)
Prefix suggestion `jq_`. Every table also gets `id` and `created_at`.

| Table | Columns |
|---|---|
| `jq_loom_master` | loom_number (1–7), width, capacity_sqm_12hr, max_colors |
| `jq_shift_checkpoint` | date, shift, checkpoint_type, supervisor, operators_present, yellow_line_clear, working_looms_count, down_looms_details (json: [{loomNumber,reason}]), floor_photos (urls), checkpoint_id, headcount_breakdown (json: [{designation,count}]) |
| `jq_plan_lines` | date, loom_number, shift, io_no, sku_no, color, size, category, planned_qty, planned_sqm, line_id, job_id, merchant |
| `jq_production_lines` | date, loom_number, shift, io_no, sku_no, color, size, category, actual_qty, start_reading, end_reading, total_reading, reason, plan_line_id, job_id, merchant, operator |
| `jq_loom_jobs` | job_id, loom_number, io_no, sku_no, color, size, category, target_qty, target_sqm, start_date, status (Active/Held/Transferred/Completed), transferred_to_loom, created_by, notes, last_updated |
| `jq_plan_schedule` | io_no, sku_no, action (Outsource/Reschedule), target_week_start, remarks, set_by |
| `jq_holidays` | date, name |
| `jq_operators` | name |
| `jq_sampling_plan` | pd_no, date, shift, loom_number, client_name, item_details, size, sampling_qty, color, remarks, sampling_id, sampling_sqm |
| `jq_sampling_production` | date, shift, loom_number, pd_no, sampling_id, actual_qty, remarks, sampling_sqm |
| `jq_cost_rates` | type, name (designation: Incharge, Assistant, Operator, Mendor), rate (daily), notes |
| storage bucket | floor photos (private; return signed URLs) |

Seed: 7 loom rows (capacity 0 until filled), the 4 designations, holidays 2026-01-26, 08-15, 10-02, 10-20, 11-09, 11-10, 11-11.
