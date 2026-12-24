# Rugs Email — database schema (Supabase project asbgfjngxsabnnzgxugu)

Updated 14 Nov 2026. All tables have RLS on with no client policies; only the edge functions (service role) read and write them.

## Tables

| Table | Columns | Notes |
|---|---|---|
| `rm_departments` | id, name, mailbox, color, created_at, track_from | One shared Gmail mailbox per team. `track_from` = work tracking / auto-assign start (null = not active). |
| `rm_users` | id, name, login, pass_hash, dept_id, role, active, perm (jsonb), access (jsonb), profile, signature, on_leave, created_at, must_change, prefs | role: Admin, Manager, CRM, Merchandiser, Executive. See `perm` keys below. |
| `rm_threads` | mailbox, gmail_thread_id, subject, snippet, counterpart_email, counterpart_name, msg_count, last_msg_at, has_in, has_out, unread, owner_id, status, promise, due_at, topic, topic_ai, topic_conf, topic_checked, flagged, folder, prev_folder, updated_at, dept_id, done_at, first_reply_at, pinned, snooze_until, remind_at, cats, ooo_sent, rules_checked, **to_addrs text[]**, **for_owner text** | One row per conversation. `to_addrs` = every To / Cc / Delivered-To address of the conversation (newest mail first, max 40). `for_owner` = the person the thread was meant for when it was handed over because they were on leave. |
| `rm_messages` | mailbox, gmail_id, gmail_thread_id, direction, from_email, from_name, to_text, cc_text, subject, snippet, body_text, body_html, sent_at, sent_by, has_attachments, attachments, labels, rfc_message_id, drive_status, drive_files, list_unsub, drive_tries, **delivered_to text** | One row per mail. direction "out" = the mailbox or anyone @rugscreation.com. `delivered_to` = Delivered-To / X-Original-To headers. |
| `rm_activity` | id, mailbox, gmail_thread_id, user_id, kind, text, at | History lines (assign, send, rule, note …). |
| `rm_mailboxes` | mailbox, cursor_s, back_s, status, last_sync, note, history_id | Gmail sync progress per mailbox; `history_id` for the Gmail History API. |
| `rm_settings` | key, value, updated_at | Shared lists and switches: rules, blocked, cats, folders, templates, circulars, history_days, gmail_write_boxes, live_at, cron_key … |
| `rm_sessions` | user_id, token_hash, created_at, expires_at, switched_by | Sign-in sessions (sha256 of the token only). |
| `rm_login_attempts` | login, fails, last_fail_at, locked_until | 5 wrong passwords = 15-minute lock. |
| `rm_scheduled` | id, user_id, mailbox, payload, send_at, status, error, created_at, sent_at | Send later. |
| `rm_presence` | mailbox, gmail_thread_id, user_id, at | "Someone is replying" warning. |
| `rm_drive_folders` | mailbox, key, folder_id, created_at | Drive folders for attachment copies. |

## `rm_users.perm` keys

| Key | Meaning |
|---|---|
| assign, transfer, delete, dashboards, buddy | 0/1 switches (Admin → Users). |
| domains | "ikea.com, kmart.com.au" — buyer domains auto-assigned to this person. |
| aliases | "merchandiser4@rugscreation.com" — extra addresses that reach this person (Admin → Users → Aliases). Their own login always counts. |
| crm_depts | ["alpha", …] — this person is the CRM ("To assign") for these teams (Person 28: every team except Shipping). |

## Auto-assign (cron `rm-alias-assign`, every 5 minutes, in this order)

Only unassigned, open Inbox mail of the last 2 days, in teams whose work tracking is active.

1. `rm_alias_assign()` — `to_addrs` contains a team member's login or alias (not the team mailbox itself).
2. `rm_domain_assign()` — sender's domain is in a team member's `perm.domains`.
3. `rm_name_assign()` — the latest incoming mail starts "Hi / Dear / Hello <first name>".
4. `rm_trail_assign()` — whoever last replied in the conversation from our side.
5. `rm_buddy_assign()` — CRM and Manager both on leave: the team's buddy / a merchandiser.

Rules 1–4 assign through `rm_auto_give()`, which applies the **leave rule** (`rm_leave_target()`):

1. If the owner is on leave, the Manager of the same team gets it, if the Manager is in.
2. If the Manager is also on leave, the least busy teammate who is in gets it.
3. If the whole team is on leave, it stays unassigned for the CRM.

A handed-over thread keeps `for_owner` and shows the tag "for <name> (on leave)".

Helper functions: `rm_addrs(text)`, `rm_open_count(user)`, `rm_greet_name(text)`, `rm_kw_topic(text)`.

**Personal mail rules (R35, 27 Nov 2026)** — `rm_users.prefs.mr35`: an array of `{id, by, name, on, stop, c:{from,dom,sub,to,att}, a:{move,topic,flag,read}}` on the person’s own row, written only through the `savePrefs` action, which updates the signed-in user’s row and no other (so a person can read and write only their own rules). A rule is never written to `rm_threads` or `rm_messages`: it is applied as a filter in that person’s own browser, so no rule can move mail for the team.


---

## WhatsApp Cloud API (Rugs Zone Workspace) — 28 Nov 2026

The number is **+91 90534 00355** (phone number ID `1461757427020580`, WABA `29540951825588608`).
It was already connected on **24 Nov 2026**; 28 Nov added the log, the opt-out switch and the admin page.

**Config** lives in `rz_msg_settings.key = 'wa_cloud'` (a JSONB value), **not** in Edge Function
secrets: `enabled`, `phone_number_id`, `waba_id`, `token`, `token_kind`, `verify_token`, `api`
(currently `v25.0`), `template_lang`, `internal_key`, `send_outbox`. The access token is read
server-side only and is never sent to a browser.

**Edge functions**

| Function | JWT | What it is |
|---|---|---|
| `wa-webhook` | off | The Meta endpoint: `GET` verification (`hub.verify_token`), `POST` delivery statuses and replies, media proof, plus the `dispatch` / `send_ask` jobs called by pg_cron. This is the **only** automatic sender. |
| `wa-admin` | off | Admin → WhatsApp page only: `waStatus`, `waLog`, `waTest`, `waPeople`, `waOptOut`. Auth is this project's own staff session (`sha256(token)` = `deleg_sessions.token_hash`), and every action but `waOptOut` needs **admin or manager**. Never returns the access token. |

Webhook URL: `https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/wa-webhook`
(already registered with Meta; the verify token is in `wa_cloud.verify_token` and is shown on the
admin page to admins only).

**Approved templates** — all one `{{1}}` body variable, language `en`:
`rz_task_followup` (UTILITY, 3 quick replies), `rz_invoice_approval` (UTILITY, 2 quick replies),
`rz_reminder` (MARKETING), `rz_notice` (MARKETING — note it carries the *task* buttons, so it is a
poor fit for a plain notice), `rz_on_whatsapp_v2` (UTILITY, no buttons — the "we are on WhatsApp" note).

**Tables**

- `wa_log` — one row per send: `to_phone`, `to_doc_id`, `template`, `params`, `kind`, `ref_id`,
  `status` (`sent` → `delivered` → `read`, or `failed` / `skipped_opt_out`), `wa_message_id`,
  `error`, `sent_by`, `net_req_id`, `created_at`, `updated_at`.
  RLS is **on with no policies**, the same as `rz_wa_asks` / `rz_wa_inbox` / `rz_wa_status` /
  `rz_msg_settings`: the browser can never read it, only the edge functions (service role) can.
  `template` is left null when the message went out as free text inside the open 24-hour window,
  so the log never claims a template that was not used.
- `rz_wa_asks`, `rz_wa_inbox`, `rz_wa_status`, `rz_msg_outbox` — the existing ask / reply /
  status / notice queues (unchanged).
- `deleg_doers.wa_alerts_off` — `true` = send this person no automatic WhatsApp. Staff phones are
  plain 10-digit in `deleg_doers.phone`; there is **no** `users` table.

**Helpers**

- `wa_phone_e164(text)` → `+91XXXXXXXXXX`, or null when the number is not a usable Indian mobile.
- `rz_staff_wa` — view (`security_invoker`, revoked from anon/authenticated) of active staff with
  `wa_phone` / `wa_msisdn` / `wa_alerts_off`.
- `wa_doer_for_phone(text)` → the person behind a number (matched on the last 10 digits, the same
  way `wa-webhook` does it) and their opt-out flag.
- `wa_log_reconcile()` → after sending straight from SQL: fills in the Meta message id (or the
  error) from the pg_net answer, then back-fills any delivery status that had **already** arrived.
  This second half matters: Meta's `delivered` webhook can land before the id is written, and the
  trigger would then find no row to update.

**Triggers** (the opt-out and the logging are enforced in the database on purpose, so the live
`wa-webhook` is untouched and any future code path obeys them too)

- `wa_optout_ask_trg` / `wa_optout_outbox_trg` — before insert: if the person has alerts off the
  row is parked (`step = 'skipped_opt_out'` / `status = 'skipped'`) so the dispatcher never picks
  it up, and the skip is still written to `wa_log` — nothing goes missing silently.
- `wa_log_ask_sent_trg` / `wa_log_outbox_sent_trg` — after update: a message that got a Meta id is
  written to `wa_log`.
- `wa_log_status_trg` — mirrors `rz_wa_status` onto `wa_log`, and never downgrades (`read` is not
  overwritten by a late `delivered`).

**Not logged:** the short conversational acknowledgements `wa-webhook` sends inside a chat
("Noted, thank you") do not touch these tables, so they are not in `wa_log`. Capturing those needs
a change inside `wa-webhook` itself.

## USD–INR Rates on WhatsApp — 30 Nov 2026

The daily rate has gone by email since 24 Nov (`fx_recipients`, edge function `fx-api`, cron
`fx-usd-inr-10am` at 04:30 UTC = 10:00 IST). Since 30 Nov the same rate also goes on WhatsApp.

- **`fx_wa_recipients`** — the WhatsApp list and nothing else: `phone` (digits only in E.164
  order, `919XXXXXXXXX`, unique), `name`, `active`, `stopped_at`, `last_sent_at`, `last_status`,
  `last_error`, `added_by`, `created_at`. RLS on with **no policies** — only `fx-api` (service
  role) reads or writes it. It is **not** the staff list: nobody is written to who is not on it,
  and `deleg_doers` / `rz_staff_wa` are not touched.
- **Template `rz_fx_daily`** (MARKETING, `en`, one `{{1}}` body variable, footer "Reply STOP to
  stop these daily updates.", no buttons) — created 30 Nov, **APPROVED**. `{{1}}` is one line,
  e.g. `30 Nov: 1 USD = ₹93.15 (▲ 0.21 vs yesterday). Week ₹92.52–₹93.15, month ₹92.52–₹94.91.`
- **How it is sent** — `fx-api` posts to the Cloud API itself with the `wa_cloud` settings (the
  same number and token as `wa-webhook`); `rz_msg_outbox` and the dispatcher are **not** used, so
  `send_outbox` stays off and no other queue is released. Template when the 24-hour window is
  shut (the normal case at 10 AM), plain text when the person wrote to us in the last day.
  Every send is written to `wa_log` with `kind = 'fx_rate'`, `ref_id = 'FX-<date>'`.
- **STOP** — before each send, a reply beginning "stop" or "unsubscribe" in `rz_wa_inbox` from
  that number (newer than the row) switches `active` off, writes `stopped_at` and logs
  `skipped_opt_out`. Nothing is ever sent to a number that said stop.
- **Settings in `deleg_meta`** — `fx_wa_settings` (`{enabled}`, unset = on), `fx_wa_last_sent`
  (one send a day), `fx_wa_tpl` (the Meta approval status, re-asked every 30 minutes).
- **`fx-api` actions** (the screen, with a Workspace session token): `fxWaSave`, `fxWaDelete`,
  `fxWaSettings`, `fxWaSendTest` (your own number only), `fxWaSendNow` (admin button), and
  `fxWaTemplate`; `fxState` now also returns `wa: { recipients, settings, last_sent, template,
  my_phone }`. The deployed source is kept in `server/fx-api.index.ts`.

## Delegation and reminders on WhatsApp — 30 Nov 2026

Every task email the Workspace sends now also goes on WhatsApp, at the same moment, to the same
person. Nothing in `deleg-api` or `wa-webhook` was changed: the join is one database trigger.

- **Trigger `rz_wa_task_from_email_trg`** on `deleg_outbox` (after insert) → function
  `rz_wa_task_from_email()`; the SQL is kept in `server/sql-wa-task-from-email.sql`.
  `deleg_outbox` is where every task email passes through (`queueEmail`), so email and WhatsApp
  cannot drift apart, and **an email type switched off in Settings → Email notifications switches
  its WhatsApp off with it** (no email row, no WhatsApp).
- **What goes** — by subject, which `deleg-api` writes exactly:
  | Email | WhatsApp kind | Template | Who |
  |---|---|---|---|
  | `New Task Assigned:` | `confirm` | `rz_task_followup` (Mark as done / Revision / Submit proof) | the person who got the task |
  | `Task due soon:` | `reminder` | `rz_reminder` (OK) | the same person |
  | `Task Completed:` | `reminder` | `rz_reminder` | the person who delegated it |
  | `Your pending tasks -` | `reminder` | `rz_reminder` | each person, 9:30 AM and 5:30 PM |
  The director's EA copy (`[Copy for …]`) is an email only, and no other email is touched.
  Within the 24-hour window the same words go as plain text instead of a template.
- **The message** is built from the task row when there is one: the task, `· due 02 Dec, 06:00 PM`
  and `· from Person 17`; the pending list reads "You have 4 pending tasks — …" with the three nearest.
- **One open question per task**: a second `New Task Assigned` for a task that still has a waiting
  `confirm` ask writes nothing, so nobody gets the same thing twice on the phone.
- **The buttons already work**: `wa-webhook` records Mark as done / Revision (with a date) /
  Submit proof against the task, so a task can be closed from WhatsApp. Proved live on 30 Nov.
- **Switches**: `wa_cloud.enabled` (all of WhatsApp), `wa_cloud.task_wa = false` (just this),
  `deleg_doers.wa_alerts_off` (one person), plus the Settings email toggles above.
- **Nothing fails quietly**: a WhatsApp problem never stops the email, and the reason is written to
  `wa_log` as `kind = 'task_wa'`, `status = 'failed'` — readable in Admin → WhatsApp.

## Birthdays — 30 Nov 2026

- **`deleg_birthdays` new columns**: `emp_code`, `mobile`, `email`, `active` (false = left the
  company, never greeted), `photo_req_at` (when we last asked them for a photo), `greeted_year`
  (the last year a wish went out — one wish per person per year), `greet_note` (a line added to
  their wish), `photo_token` (the one-person secret in the photo link).
- **Storage bucket `birthday-photos`** — **private**. Nothing is public: the module reads a photo
  through a signed URL from the edge function, never straight from the bucket.
- **Edge function `bday-api`** — the module's only back end (list, add/edit, ask for a photo,
  send a wish now, auto-send on/off, failed sends). Checks the Rugs Zone session token and
  refuses anybody who is not an admin.
- **Edge function `bday-photo`** — the public page `birthday-photo.html` calls it with `?t=<photo_token>`:
  it answers the person's first name, takes one JPG/PNG/WebP (max 8 MB) and puts it in the bucket.
  No session, no key in the page — the token is the only way in.
- **WhatsApp template `rz_birthday_wish`** — the approved template the wish goes out on.
- **Cron `birthday-greetings-daily`** — 03:30 UTC (09:00 IST) every day; it only sends when
  auto-send is switched on in the module, and it skips anybody whose `greeted_year` is this year
  or whose `active` is false.

## Sampling Numbers (2 Dec 2026)

- `sampling_series` — article_key (RUG, PUF, CAR, CUS, THR, BSK, BTH), article_name, prefix (e.g. `RC-RUG-`), start_no, sort_order, active. Admin edits prefix and start number in the module's Settings tab.
- `sampling_issued` — one row per number taken: article_key, seq, number_text, issued_on (IST day), issued_at, issued_by, issued_by_name, photo_path, photo_by_name, photo_at; unique (article_key, seq) so a number can never be given twice.
- `sampling_roles` — doc_id → sampler (EMPCEUO44 Person 21) / photographer (EMPZ6VDDA Person 23 Photographer, EMPFX4RM4 Person 22) / admin (Person 9, rajesh_kumar_showroom). The tile list `SAMPLING_IDS` in index.html must match.
- `sampling_undo_log` — every number undone within 5 minutes of taking (undo is blocked once a photo folder is added).
- `sampling_next(article, n)` — the next n free numbers from start_no (service role only).
- Edge function `sampling-api` (`state`, `numbers`, `issue`, `undo`, `photoSave`, `history`, `report`, `seriesSave`, `seriesAdd`) — Rugs Zone session token + a row in `sampling_roles`. After 7 numbers taken today for an article, 10 more are shown (then 10 more per further 7).
- `sampling_cfg` (key, value) — `fms_from` = first handler-done date shown in the Samples tab. SQL fns `sampling_fms_rows/shade/photo` (service role only) read/update `deleg_sampling_ios.data` skus (shadeCard, costing.startedAt, photo) under a row lock; edge fns `fmsList/fmsShade/fmsPhoto/fmsCfg` (sampling-api v4).

## 4 Dec 2026 additions

- `rm_settings.deleted_user_prefs` — `{ <user id>: { name, login, at, prefs } }`, written by `deleteUser` so a deleted user's personal rules (`prefs.mr35`) are kept. `rm_settings.deleted_users` keeps only name/login for "Name (deleted)".
- `rm_check_password(login, pw)` — bcrypt (`crypt`, cost 10); `rm_set_password` writes it. The browser never hashes a password.
- Triggers on `deleg_outbox` (BEFORE INSERT): `rz_outbox_fix_deadline_ist` (task emails: deadline text rewritten to IST from `deleg_tasks.deadline`) and `rz_outbox_fix_visit_ist` (subject and body of "Buyer visiting — …" / "Inspection visit — …": UTC text converted to IST).
- Mail server files update themselves from `server/local-server/version.txt` (now `2026-12-04-b`).

## 5:30 pm pending-mail task (8 Dec 2026)
Edge function `mail-pending-task` (own key, actions preview/send/verify), cron `mail-pending-task-1730` (12:00 UTC, Mon-Sat), tables `mail_pending_cfg`, `mail_pending_tokens`, `mail_pending_runs` (one row per person per day; no repeats). Counts come from the office server action `pendingCounts`. Rugs Email login → Rugs Zone person exceptions are in `FIXED` inside the function.

## Complaint & Help (14 Dec 2026)
Tables (RLS on, no policies - only edge fn `complaint-api` touches them): `ch_tickets` (one row per complaint, id `CH2612-0001` from `ch_next_id()` / seq `ch_ticket_seq`), `ch_events` (timeline, `public` = shown to the complainant), `ch_people` (who gets alerts per category, `*` = HR desk), `ch_categories` (7 rows; `harassment` confidential), `ch_settings` (sla_hours, work_hours, auto_close_days, qr_base_url, workspace_url, wa_template + fallback, test_phones, cron_key). Fn `ch_due(start, hours)` = working-hours target (9-19, Sunday off). PHOTOS + VOICE NOTES IN GOOGLE DRIVE ONLY (rule 14 Dec 2026): Drive of `ch_settings.drive_owner` (default mis@rugscreation.com) via RUGS_SA_JSON, folder `Complaint & Help Files/<YYYY-MM>/<ticket>`, rows store `gd:<fileId>`, folder ids cached as `ch_settings` keys `drv:*`, screens get 1-hour HMAC links served by the function (GET ?f=&e=&s=). Old bucket `complaint-files` is no longer written. Cron `complaint-help-tick` every 15 min. Message rule `complaint` (sms on, wa off - WhatsApp sent by the function, logged in `wa_log` kind `complaint`). Public QR form `/help.html`; module `modules/complaint-help.html` as `COMPLAINTHELP_HTML_B64`.

## Buyer orders from the ERP API (14 Dec 2026)
Tables (RLS on, no grants - only edge fn `buyer-orders-api` / `erp.ts` touches them): `bo_erp_config` (one row id=1: url, method, auth_type none/header/bearer/basic, header_name, basic_user, params jsonb, paging none/page/next + page_param/per_page_param/per_page/next_path, rows_path, mapping jsonb {our_field: erp_field_path}, interval_min 5/15/30/60, source `sheets` (default) / `erp`, cron_key, last_sync_at/last_ok_at/last_rows/last_error), `bo_erp_secret` (one row: the API key / token / password as JSON text - never sent to a page, never logged), `bo_erp_orders` (PK buyer_code+so_no+line_no; po_no, sku, description, qty, unit, value, order_date, ship_date, stages jsonb, shipped_qty, status, raw jsonb, removed/removed_at when the line is gone from the ERP, first_seen, synced_at), `bo_erp_sync_log` (each sync: by, ok, pages, fetched, upserted, removed, ms, error). Cron `bo-erp-sync-tick` (*/5) posts action `boErpTick` with `bo_erp_config.cron_key`; it syncs when interval_min has passed. A failed sync keeps the rows and sets last_error. When source=`erp`, `ordersForBuyer` (dashboard, buyer portal, buyer logins, ?api=orders) reads `bo_erp_orders` (open lines only) in the same shape as the Sheet version. Settings changes logged in `deleg_buyer_activity` (event `erp_settings_changed`). Source: `server/buyer-orders-api/` (deployed v30), panel `server/erp-panel.view.js` via `server/patch-erp-connect.js`.

`bo_buyer_alias` (erp_code pk, app_code; RLS on) - trigger `bo_erp_orders_alias` renames ERP buyer codes to ours on every save. To fix a new mismatch, add a row.
## Campaigns (15 Dec 2026)
Tables (RLS on, no grants - only edge fn `campaign-api`): `cmp_lists`, `cmp_members` (list_id, email, name, company, country; unique per list), `cmp_campaigns` (status draft/scheduled/sending/paused/sent, html, list_ids, daily_cap, from_email), `cmp_sends` (one row per recipient: token, status queued/claimed/sent/failed/skipped, open_count, click_count), `cmp_suppress` (global unsubscribe list). Cron `cmp-tick-1min` calls `campaign-api` action `tick` with `deleg_meta.cmp_cron_key`; ~25 mails/min, per-campaign daily cap + 1500/day per mailbox. Senders allowed: `deleg_meta.cmp_senders` (json array, default marketing@rugscreation.com). Public links: `?o=` open pixel, `?c=&u=` click, `?x=` unsubscribe -> /unsubscribe.html. Audience can be copied from `mc_contacts` (Marketing).


`cmp_assets` (id, kind image/file, name, path, url, mime, bytes, width, height, created_by, created_at; RLS on, no grants) + public bucket `campaign-assets` (8 MB), served by edge function `campaign-files` (assetList/assetUpload/assetDelete, same access rule as campaign-api).

`cmp_templates` (id, name, html, created_by, created_at; RLS on, no grants): saved campaign designs, served by `campaign-files` actions tplList/tplSave/tplDelete.
- cd_inv_auto_buyer_sweep() (cron 'cd-auto-approve-buyer', every 15 s) + cd_inv_auto_buyer(p_uid,p_pin): International invoice with d.duty='Buyer' and status Submitted is approved 1 min after submitted_at (appr_name 'Automatic (buyer''s account)'). 15 Dec 2026.

Functions `cmp_scan(list)` and `cmp_clean(list,kind,country,company,dry)` (security definer, no grants) power list clean-up; edge function `campaign-clean` calls them.
Functions `cmp_clean_ids(list,kind,country,company)`, `cmp_clean_list(list,kind,country,company,q,off,lim,ids_only)` and `cmp_delete_ids(list,ids bigint[])` (security definer, no grants) power the Clean up review page; `campaign-clean` v2 actions cleanList and cleanDelete.

## Fair Costing (16 Dec 2026)
Tables (RLS on, no policies - only edge fn `faircosting-api` touches them): `fc_people` (who can open it: steps shade/photo/photowiz/sheet/price/pricewiz, `cost` = sees costings, `admin`; edited in the module, People and access), `fc_articles` (no unique while not deleted, `sheet` jsonb = costing, `rev` stops two people overwriting each other, `photo`/`card` = `gd:<driveFileId>`), `fc_steps` (one answer per article + step; price row holds amt/unit), `fc_log` (`cost` rows only for people who see costings), `fc_photos` (every photo of an article, unique article + file name), `fc_rc` (Rugs Connect products: code, image links), `fc_rates` (1,298 rates from RATE LIST-2025.xlsx), `fc_settings` (sign_key, drive_owner, fair, cached Drive folder ids). SQL fns `fc_set_step`, `fc_save_sheet`, `fc_people_save` (service role only) hold the order and lock rules under a row lock. Drive folder `Fair Costing Files/<fair>/<article>`. The price sum is in two places that must stay the same: `calc()` in `modules/fair-costing.html` and in `server/faircosting-api.index.ts`. Tile follows `fc_people` (`fcAccessCheck` in index.html). Folder sync: `server/fair-sync/fair-sync.ps1` (Windows scheduled task, -Setup / -Remove) calls `syncNames` + `syncAdd` with a key whose sha256 is `fc_settings.sync_hash`; it can do nothing else.

## HRMS read-only sync (18 Dec 2026)
Source: hr.jet66.cloud API Apps (app "Rugs Zone", company RUGS CREATION, reads Employees / Attendance / Punches; headers `X-Client-Id` + `X-Client-Secret`). Tables (RLS on, no grants - only edge fn `hrms-api`): `hr_config` (one row id=1: base_url, company, emp_path/att_path/punch_path, interval_min 10/15/30/60, enabled, cron_key, last_sync_at/last_ok_at/last_error), `hr_secret` (one row: client_id, client_secret - written from HRMS > Connect, never sent to a page or logged), `hr_employees` (PK emp_key = emp_code or id; name, department, designation, mobile, email, dob, doj, active, raw), `hr_attendance` (PK emp_key+att_date; status, in_time, out_time, hours, raw), `hr_punches` (PK punch_id; emp_key, punched_at, direction, device, raw), `hr_sync_log`, `hr_emp_link` (doc_id -> emp_key, manual match of a Rugs Zone login to an HRMS employee). Cron `hrms-sync-tick` (*/10) posts `hrTick` with `hr_config.cron_key`; it syncs only when enabled and interval_min has passed (employees full, attendance + punches last 2 days). Field names are matched loosely (see `pick()` lists in the function); the real names are checked with Connect > Test. Access: admins change everything; "hrms" in visible_modules = read only. Screen: `server/hrms.view.js` wired by `server/patch-hrms.js`. Source: `server/hrms-api.index.ts` (deployed v1).

HRMS v2 (18 Dec 2026): real paths are `/employees`, `/attendance/daily`, `/punches` (+ `/attendance/summary`, `/companies`, `/accounts/journal`); the HRMS allows at most 7 days per call, so syncs run in 7-day windows. Employee rows: code, name, shift, gender, mobile, status, enroll_id, department, designation, date_of_joining. Punch rows: id, code (may be null), enroll_id, punch_time, direction (INOUT), reader - matched to employees by code or enroll_id with leading zeros ignored. `hrMine` (any signed-in user, own data only) matches a login to an employee by `hr_emp_link`, then `deleg_doers.emp_code`, then mobile (last 10 digits), then unique exact name. The Attendance tile now shows this (`window.HRMS_ATT = true`); the old Punch In/Out widget, log-out question and nudges are off; `deleg_attendance` and the attendancePunchIn/Out actions are untouched.
