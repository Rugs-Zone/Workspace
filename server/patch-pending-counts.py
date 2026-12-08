# 8 Dec 2026: office server answers "pendingCounts" (numbers only) for the 5:30 pm Rugs Zone task.
p='server/local-server/server.mjs'; s=open(p).read()
if '__pendcount' in s: raise SystemExit('already applied')
code='''    /* __pendcount 8 Dec 2026: per-person count of today's (before 4 pm IST) mails not marked done, Team Alpha + Team Pulse.
       Only the Rugs Zone function mail-pending-task may ask: the one-time token is checked back with it. */
    if (pj.action === "pendingCounts") {
      const hh = { "content-type": "application/json" };
      const v = await fetch("https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/mail-pending-task", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", token: String(pj.pull || "") }) }).then((x) => x.json()).catch(() => ({}));
      if (v.ok !== true) { log("REFUSED pendingCounts"); rs.writeHead(403, hh); return rs.end('{"error":"not allowed"}'); }
      const r = await pool.query(`
        with t as (
          select dep.id dept_id, dep.mailbox, th.owner_id
          from public.rm_threads th
          join public.rm_departments dep on lower(dep.mailbox)=lower(th.mailbox) and (lower(dep.mailbox) like 'teamalpha@%' or lower(dep.mailbox) like 'teampulse@%')
          where coalesce(th.folder,'inbox')='inbox' and coalesce(th.status,'new')<>'done'
            and exists (select 1 from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id and m.direction='in'
              and m.sent_at >= (date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
              and m.sent_at <  ((date_trunc('day', now() at time zone 'Asia/Kolkata') + interval '16 hours') at time zone 'Asia/Kolkata')))
        select split_part(lower(t.mailbox),'@',1) team, u.login, u.name, (t.owner_id is null or u.id is null) ownerless, count(*)::int n
        from t
        left join lateral (select v.id, v.login, v.name from public.rm_users v
          where v.active and (v.id = t.owner_id or (t.owner_id is null and v.dept_id = t.dept_id and v.role='Manager' and lower(v.login) not like 'neha@%'))
          order by v.name limit 1) u on true
        group by 1,2,3,4 order by 1,3`);
      log("pendingCounts served:", r.rows.length, "rows");
      rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, rows: r.rows }));
    }
'''
mark='    if (pj.action === "serverStatus") {'
assert s.count(mark)==1
open(p,'w').write(s.replace(mark, code+mark))
