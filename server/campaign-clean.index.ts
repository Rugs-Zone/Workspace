// campaign-clean v1 (deployed on Supabase). Calls SQL functions cmp_scan(list) and cmp_clean(list, kind, country, company, dry).
// Actions: cleanScan {list_id}; cleanRun {list_id, kind: invalid|role|empty|dupes_other|dupes_same|country|company, country?, company?, dry (default true)}.
// Same access rule as campaign-api: Workspace session, admin or "campaigns" in visible_modules. Full source lives in Supabase (get_edge_function).
