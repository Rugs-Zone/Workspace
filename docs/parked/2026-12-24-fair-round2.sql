-- Fair Costing round 2, 24 Dec 2026. Safe to run twice. Apply ONLY after approval, with the Supabase CLI.
-- Adds new tables only. Nothing here changes or deletes an article, a costing or a rate that is already stored.

-- A. rate book (the old fc_rates stays untouched: it is the RATE LIST-2025 import). Every change is a new row, so the history stays.
create table if not exists fc_rate_book (
  id bigserial primary key,
  item text not null,
  kind text not null check (kind in ('yarn','process','forwarding')),
  unit text not null default '',
  rate numeric(14,4) not null check (rate >= 0),
  currency text not null default 'INR' check (currency in ('INR','USD')),
  valid_from date not null default current_date,
  set_by text,
  set_by_name text,
  at timestamptz not null default now()
);
create index if not exists fc_rate_book_item on fc_rate_book (lower(item), kind, id desc);
alter table fc_rate_book enable row level security;

-- B. approval flow Draft -> Checked -> Approved (one row per article)
create table if not exists fc_approvals (
  article_id bigint primary key,
  state text not null default 'draft' check (state in ('draft','checked','approved')),
  sent_by text, sent_by_name text, sent_at timestamptz,
  checker text, checker_name text, checked_at timestamptz,
  approver text, approver_name text, approved_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table fc_approvals enable row level security;

-- D. buyer visit notes
create table if not exists fc_visit_notes (
  id bigserial primary key,
  article_id bigint not null,
  buyer text not null,
  liked boolean not null,
  asked_price numeric(14,2),
  asked_cur text not null default 'USD' check (asked_cur in ('INR','USD','EUR','GBP')),
  remark text,
  by_doc text,
  by_name text,
  at timestamptz not null default now(),
  is_deleted boolean not null default false
);
create index if not exists fc_visit_notes_art on fc_visit_notes (article_id) where not is_deleted;
alter table fc_visit_notes enable row level security;

-- E. daily backup at 02:00 IST (20:30 UTC). The key is read inside the database, never written here.
insert into fc_settings(key, value) values ('cron_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;
do $$ begin
  if exists (select 1 from cron.job where jobname = 'fair-costing-daily-backup') then perform cron.unschedule('fair-costing-daily-backup'); end if;
  perform cron.schedule('fair-costing-daily-backup', '30 20 * * *', $c$
    select net.http_post(url := 'https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/faircosting-api',
      body := jsonb_build_object('action','backupCron','cron_key',(select value from public.fc_settings where key='cron_key')),
      headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 140000)$c$);
end $$;
