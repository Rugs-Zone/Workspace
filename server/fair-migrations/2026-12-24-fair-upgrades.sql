-- Fair Costing upgrades 24 Dec 2026. Safe to run twice. Apply ONLY after approval (supabase db query / migration), then deploy faircosting-api.
-- Nothing here deletes or changes costing or article data.

-- item 2: photos removed from the folder are only marked (never deleted); a changed file keeps its old version as history
alter table fc_photos add column if not exists state text not null default 'ok' check (state in ('ok','removed','old'));
alter table fc_photos add column if not exists size bigint;
alter table fc_photos add column if not exists mtime text;
alter table fc_photos add column if not exists version int not null default 1;
alter table fc_photos add column if not exists state_at timestamptz;

-- item 4: weekly Drive check results
create table if not exists fc_health_checks (
  id bigserial primary key,
  run_id text not null,
  at timestamptz not null default now(),
  kind text not null,            -- photo | card
  article_id bigint,
  photo_id bigint,
  file text,
  ok boolean not null,
  error text
);
create index if not exists fc_health_checks_run on fc_health_checks (run_id, ok);
alter table fc_health_checks enable row level security;

-- item 6: a snapshot of the costing at every save
create table if not exists fc_costing_versions (
  id bigserial primary key,
  article_id bigint not null,
  rev int,
  saved_by text,
  saved_by_name text,
  at timestamptz not null default now(),
  kind text,
  json jsonb not null
);
create index if not exists fc_costing_versions_art on fc_costing_versions (article_id, id desc);
alter table fc_costing_versions enable row level security;

-- item 4: weekly job (Sunday 03:30 IST = 22:00 UTC Saturday). The key is read inside the database, never written here.
insert into fc_settings(key, value) values ('cron_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;
do $$ begin
  if exists (select 1 from cron.job where jobname = 'fair-costing-weekly-check') then perform cron.unschedule('fair-costing-weekly-check'); end if;
  perform cron.schedule('fair-costing-weekly-check', '0 22 * * 6', $c$
    select net.http_post(url := 'https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/faircosting-api',
      body := jsonb_build_object('action','healthCron','cron_key',(select value from public.fc_settings where key='cron_key')),
      headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 140000)$c$);
end $$;

-- item 8: one cheap fingerprint of everything the page shows. The page asks first and only fetches the full list when this changed.
create or replace function fc_ping() returns text language sql stable security definer set search_path = public as $$
  select md5(concat_ws('|',
    (select coalesce(max(updated_at)::text,'') || count(*)::text from fc_articles where not is_deleted),
    (select coalesce(max(id)::text,'0') || '/' || count(*)::text from fc_photos where state = 'ok'),
    (select coalesce(max(id)::text,'0') from fc_log),
    (select coalesce(max(at)::text,'') || count(*)::text from fc_steps),
    (select coalesce(max(added_at)::text,'') || count(*)::text from fc_people),
    (select count(*)::text || '/' || coalesce(sum(n),0)::text from fc_rc),
    (select count(*)::text from fc_label_prints)));
$$;
revoke all on function fc_ping() from public, anon, authenticated;

-- item 11: label history can reprint exactly the same set
alter table fc_label_prints add column if not exists theme text;
alter table fc_label_prints add column if not exists opts jsonb;

-- item 3: every 10 minutes: Rugs Connect check (does not depend on the office PC any more) + outage alert + unfinished weekly photo check
do $$ begin
  if exists (select 1 from cron.job where jobname = 'fair-costing-watch') then perform cron.unschedule('fair-costing-watch'); end if;
  perform cron.schedule('fair-costing-watch', '*/10 * * * *', $c$
    select net.http_post(url := 'https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/faircosting-api',
      body := jsonb_build_object('action','watchCron','cron_key',(select value from public.fc_settings where key='cron_key')),
      headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 140000)$c$);
end $$;
