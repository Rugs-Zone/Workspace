// 7 Dec 2026: Team Pulse - buyer list routing (Jatin / Ashish), Ashok's mail -> Jatin, dashboard chips only Ashish + Jatin.
const fs=require('fs');
const rep=(s,a,b)=>{const c=s.split(a).length-1;if(c!==1)throw new Error('expected 1 of: '+a.slice(0,60)+' found '+c);return s.replace(a,b)};
let f='local-server/server.mjs',s=fs.readFileSync(f,'utf8');
if(!s.includes('rm-pulse-routing')){
const J=['turnerbianca','hansehome','lightliving','sissyboy','blomus','nourison','rossman','fancy*','iteminternational'];
const A=['jja*','flairrugs','deekhoorn','loods','liverpool','eurogroup','lightly','floralis','yuugen'];
const vals=J.map(k=>`('${k.replace('*','')}','jatin',${k.endsWith('*')})`).concat(A.map(k=>`('${k.replace('*','')}','ashish',${k.endsWith('*')})`)).join(',');
s=rep(s,'  /* __buyerhandler 7 Dec 2026',`  /* __pulseroute 7 Dec 2026: TEAM PULSE ROUTING. (1) the buyer list: mail from those buyers that nobody owns goes to Jatin (TBM, HHG, LGH, SUKI, BLM, NSU, MILES, FANCY, ITS)
     or Ashish (JJF, FRA, BASIC LABEL, OSCAR, LP, EUROG, LTA, FLI, C&D). A buyer is recognised by its name inside the sender address or the subject.
     (2) everything owned by Ashok that is not done moves to Jatin Munjal, so mail that is given to Ashok by any other rule ends up with Jatin within a minute. */
  every(60000, sql("rm-pulse-routing", \`do $$ declare r record; begin
    for r in
      select th.mailbox, th.gmail_thread_id, u.id new_id, u.name new_name
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      join lateral (select coalesce((select m.subject from public.rm_messages m where m.mailbox=th.mailbox and m.gmail_thread_id=th.gmail_thread_id limit 1),'') subj) sb on true
      join (values \${vals}) rt(kw, who_name, email_only)
        on (position(rt.kw in regexp_replace(lower(coalesce(th.counterpart_email,'')),'[^a-z0-9]','','g'))>0
            or (not rt.email_only and position(rt.kw in regexp_replace(lower(sb.subj),'[^a-z0-9]','','g'))>0))
      join public.rm_users u on u.dept_id=tp.id and u.active and lower(u.name) like rt.who_name||'%'
      where th.owner_id is null and coalesce(th.status,'new')='new' and coalesce(th.folder,'inbox')='inbox'
        and th.last_msg_at >= now() - interval '14 days' and coalesce(th.has_in,true)
        and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com'
    loop
      update public.rm_threads set owner_id=r.new_id, status='open', for_owner=null, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id and owner_id is null;
      if found then insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Auto-assigned to ' || r.new_name || ' \\u2014 buyer list of Team Pulse'); end if;
    end loop;
    for r in
      select th.mailbox, th.gmail_thread_id, j.id new_id, j.name new_name
      from public.rm_threads th
      join public.rm_departments tp on lower(tp.mailbox)=lower(th.mailbox) and lower(tp.mailbox) like 'teampulse@%'
      join public.rm_users a on a.id=th.owner_id and lower(a.name) like 'ashok%' and a.dept_id=tp.id
      join public.rm_users j on j.dept_id=tp.id and j.active and lower(j.name) like 'jatin%'
      where coalesce(th.status,'new')<>'done' and coalesce(th.folder,'inbox') not in ('deleted','purged')
    loop
      update public.rm_threads set owner_id=r.new_id, updated_at=now()
       where mailbox=r.mailbox and gmail_thread_id=r.gmail_thread_id;
      insert into public.rm_activity (mailbox, gmail_thread_id, user_id, kind, text)
        values (r.mailbox, r.gmail_thread_id, null, 'assign', 'Moved from Ashok to ' || r.new_name || ' \\u2014 Team Pulse rule');
    end loop; end $$;\`));
  /* __buyerhandler 7 Dec 2026`);
fs.writeFileSync(f,s);}
f='../.tmp/email.html';s=fs.readFileSync(f,'utf8');
if(!s.includes('__pulsechips')){
s=rep(s,"${PEOPLE.filter(p=>p.dept===who(ME0).dept&&p.id!==ME0&&p.role!=='Admin'&&(who(ME0).role!=='Admin')).map(","${PEOPLE.filter(p=>p.dept===who(ME0).dept&&p.id!==ME0&&p.role!=='Admin'&&(who(ME0).role!=='Admin')&&!(typeof pulseHide==='function'&&pulseHide(p))).map(");
s=s.replace(/\s*$/,'')+"\n<script>/* __pulsechips 7 Dec 2026: Team Pulse manager dashboard chips - only Ashish and Jatin */function pulseHide(p){try{var d=dept(p.dept);if(!d||!/pulse/i.test(d.name||''))return false;return /^(arun|ashok|team)\\b/i.test(String(p.name||'').trim())}catch(e){return false}}</script>\n";
}
s=s.replace(/const APP_BUILD='[^']*'/,"const APP_BUILD='2026-12-07-8'");
fs.writeFileSync(f,s);console.log('ok');
