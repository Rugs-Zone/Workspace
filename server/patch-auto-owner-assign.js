// 7 Dec 2026: (1) auto-owner by the buyer's usual handler (95%); (2) any team member may assign inside his own team (server side).
const fs = require('fs');
const rep = (s, a, b) => { const c = s.split(a).length - 1; if (c !== 1) throw new Error('expected 1 of: ' + a.slice(0, 60) + ' found ' + c); return s.replace(a, b); };
/* ---- server.mjs: the timer ---- */
let f = 'local-server/server.mjs', s = fs.readFileSync(f, 'utf8');
if (!s.includes('rm-buyer-handler')) {
  s = rep(s, '  every(300000, sql("rm-keyword-topics"', `  /* __buyerhandler 7 Dec 2026: the buyer's USUAL HANDLER. A new mail nobody was given by the alias / domain / name / trail rules
     (so it has been waiting 3+ minutes) goes to the one team member who handled 95% or more of that buyer's earlier conversations
     (at least 3 of them, last 12 months, same team). Never touches a mail that has an owner; skipped when that person is on leave. */
  every(60000, sql("rm-buyer-handler", \`do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, h.owner_id new_id, u.name new_name, h.n, h.tot
      from public.rm_threads th
      join public.rm_departments dep on lower(dep.mailbox)=lower(th.mailbox) and dep.track_from is not null
      join lateral (select o.owner_id, o.n, o.tot from (
          select x.owner_id, count(*)::int n, (sum(count(*)) over ())::int tot from public.rm_threads x
          where lower(x.mailbox)=lower(th.mailbox) and lower(x.counterpart_email)=lower(th.counterpart_email)
            and x.owner_id is not null and x.gmail_thread_id<>th.gmail_thread_id and x.last_msg_at >= now() - interval '12 months'
          group by x.owner_id) o order by o.n desc limit 1) h on true
      join public.rm_users u on u.id=h.owner_id and u.dept_id=dep.id and u.active and u.role<>'Admin' and coalesce(u.on_leave::text,'') not in ('true','t')
      where th.owner_id is null and coalesce(th.status,'new')='new' and coalesce(th.folder,'inbox')='inbox'
        and th.last_msg_at >= now() - interval '2 days' and th.last_msg_at <= now() - interval '3 minutes'
        and coalesce(th.has_in,true) and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
        and h.tot >= 3 and h.n::numeric / h.tot >= 0.95
        and not exists (select 1 from public.rm_activity a where a.mailbox=th.mailbox and a.gmail_thread_id=th.gmail_thread_id and a.user_id is not null and a.kind in ('assign','take','transfer'))
    loop
      update public.rm_threads set owner_id=r.new_id, status='open', for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is null;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' \\u2014 usual handler of this buyer (' || r.n || ' of ' || r.tot || ' earlier conversations)'); end if;
    end loop; end $$;\`));
  every(300000, sql("rm-keyword-topics"`);
  fs.writeFileSync(f, s);
}
/* ---- bundle: a member may assign inside his own team ---- */
f = 'local-server/rugs-mail.bundle.mjs'; s = fs.readFileSync(f, 'utf8');
if (!s.includes('__teamassign')) {
  s = rep(s, 'if ("owner_id" in patch && patch.owner_id && patch.owner_id !== u.id && !can(u, "assign")) throw new E("You can\'t assign mail to others", 403);',
    'const needAssign = "owner_id" in patch && patch.owner_id && patch.owner_id !== u.id && !can(u, "assign");   /* __teamassign 7 Dec 2026: a member may assign inside his OWN team (checked below) */');
  s = rep(s, '          if (!ow || ow.active === false) throw new E("That person is not an active user", 400);',
    '          if (!ow || ow.active === false) throw new E("That person is not an active user", 400);\n          if (needAssign && String(u.dept_id || "") !== String(teamId || "")) throw new E("You can\'t assign mail to others", 403);');
  fs.writeFileSync(f, s);
}
console.log('auto-owner + team assign patched');
