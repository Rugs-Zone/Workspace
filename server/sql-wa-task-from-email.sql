-- 30 Nov 2026 — every task email the Workspace sends also goes on WhatsApp.
-- Applied to Supabase (project asbgfjngxsabnnzgxugu) as migration
-- rz_wa_task_from_email + rz_wa_task_from_email_fix_norow. Kept here for the record.
--
-- Why it hangs off deleg_outbox: that is the one place every task email passes
-- through (deleg-api queueEmail), so WhatsApp and email can never drift apart,
-- and switching an email type off in Settings → Email notifications switches its
-- WhatsApp off with it (no email row, no WhatsApp).
--
-- What it writes: a row in rz_wa_asks, which the live wa-webhook dispatcher
-- (pg_cron rz-wa-cloud-tick, every minute) sends with the templates it already
-- uses — rz_task_followup for a new task (Mark as done / Revision / Submit
-- proof), rz_reminder for a reminder (OK). Nothing in wa-webhook was changed.
--
-- Covered subjects (deleg-api writes exactly these):
--   New Task Assigned:   → kind 'confirm'   (to the person who got the task)
--   Task due soon:       → kind 'reminder'  (the deadline reminder)
--   Task Completed:      → kind 'reminder'  (to the person who delegated it)
--   Your pending tasks - → kind 'reminder'  (the 9:30 AM / 5:30 PM list)
-- Never: the director's EA copy ("[Copy for …]"), and anything else at all.
--
-- Switches: rz_msg_settings.wa_cloud.enabled (the whole WhatsApp system),
--   wa_cloud.task_wa = false (just this), deleg_doers.wa_alerts_off (per person),
--   and the existing wa_optout_ask_trg, which parks an ask for somebody who has
--   alerts off and logs the skip.

create or replace function public.rz_wa_task_from_email()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $$
declare
  v        jsonb;
  k        text;
  q        text;
  ph       text;
  d        record;
  t        record;
  n_open   int;
  tops     text;
begin
  select value into v from public.rz_msg_settings where key = 'wa_cloud';
  if not coalesce((v->>'enabled')::boolean, false) or coalesce(v->>'token','') = '' then return new; end if;
  if coalesce((v->>'task_wa')::boolean, true) = false then return new; end if;

  if new.subject like '[Copy for %' then return new; end if;

  if    new.subject like 'New Task Assigned:%'   then k := 'confirm';
  elsif new.subject like 'Task due soon:%'       then k := 'reminder';
  elsif new.subject like 'Task Completed:%'      then k := 'reminder';
  elsif new.subject like 'Your pending tasks -%' then k := 'reminder';
  else return new;
  end if;

  select doc_id, name, delegation_name, phone, coalesce(wa_alerts_off, false) as off
    into d
    from public.deleg_doers
   where lower(email) = lower(coalesce(new.to_email, ''))
     and coalesce(is_deleted, false) = false
   order by (public.wa_phone_e164(phone) is not null) desc, coalesce(is_admin, false) desc
   limit 1;
  if d.doc_id is null or d.off then return new; end if;

  ph := replace(coalesce(public.wa_phone_e164(d.phone), ''), '+', '');   -- digits, as Meta sends them back
  if ph = '' then return new; end if;

  -- always SELECT INTO, even with no task id: that leaves t assigned (all NULLs)
  select id, task, deadline, delegated_by
    into t
    from public.deleg_tasks
   where id = coalesce(nullif(new.task_id, ''), '~no~such~task~');

  if k = 'confirm' then
    if new.task_id is not null and new.task_id <> ''
       and exists (select 1 from public.rz_wa_asks
                    where task_id = new.task_id and kind = 'confirm' and status = 'waiting') then
      return new;                      -- one open question per task
    end if;
    q := coalesce(t.task, replace(new.subject, 'New Task Assigned: ', ''));
    if t.deadline is not null then
      q := q || ' · due ' || to_char(t.deadline at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM');
    end if;
    if coalesce(t.delegated_by, '') <> '' then q := q || ' · from ' || split_part(t.delegated_by, ' - ', 1); end if;

  elsif new.subject like 'Task due soon:%' then
    q := 'Due soon: ' || coalesce(t.task, replace(new.subject, 'Task due soon: ', ''));
    if t.deadline is not null then
      q := q || ' · ' || to_char(t.deadline at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM');
    end if;

  elsif new.subject like 'Task Completed:%' then
    q := coalesce(nullif(new.header_text, ''), 'Completed') || ': ' ||
         coalesce(t.task, replace(new.subject, 'Task Completed: ', ''));

  else
    select count(*) into n_open from public.deleg_tasks
     where status = 'Pending' and assignee = d.delegation_name;
    select string_agg(x.task, ' | ') into tops from (
      select left(task, 60) as task from public.deleg_tasks
       where status = 'Pending' and assignee = d.delegation_name
       order by deadline nulls last limit 3) x;
    if coalesce(n_open, 0) = 0 then return new; end if;
    q := 'You have ' || n_open || ' pending task' || case when n_open = 1 then '' else 's' end ||
         case when tops is null then '' else ' — ' || tops end;
  end if;

  q := regexp_replace(coalesce(q, ''), '\s+', ' ', 'g');
  if q = '' then return new; end if;

  insert into public.rz_wa_asks (kind, task_id, to_doc_id, to_phone, asked_by, question)
  values (k, nullif(new.task_id, ''), d.doc_id, ph, null, left(q, 700));

  return new;
exception when others then
  -- a WhatsApp problem must never stop an email being queued, but it is written down
  begin
    insert into public.wa_log (to_phone, template, params, kind, ref_id, status, error, sent_by)
    values (coalesce(ph, 'n/a'), null, '[]'::jsonb, 'task_wa', nullif(new.task_id, ''), 'failed',
            left(SQLERRM, 300), 'rz_wa_task_from_email');
  exception when others then null;
  end;
  return new;
end $$;

drop trigger if exists rz_wa_task_from_email_trg on public.deleg_outbox;
create trigger rz_wa_task_from_email_trg
after insert on public.deleg_outbox
for each row execute function public.rz_wa_task_from_email();
