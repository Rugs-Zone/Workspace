// 7 Dec 2026: Internal mail - lives ONLY in Rugs Email's own database (nothing goes through Gmail). Server (list bundle + router) + app.
const fs=require('fs');
const rep=(s,a,b)=>{const c=s.split(a).length-1;if(c!==1)throw new Error('expected 1 of: '+a.slice(0,70)+' found '+c);return s.replace(a,b)};
let f='local-server/server.mjs',s=fs.readFileSync(f,'utf8');
if(!s.includes('"imSend"')) s=rep(s,'if (a === "report" || a === "reports" || a === "reportDone") return "list";','if (a === "report" || a === "reports" || a === "reportDone" || a === "reportShot" || a === "imSend" || a === "imList" || a === "imRead") return "list";');
fs.writeFileSync(f,s);
f='local-server/rugs-mail-list.bundle.mjs';s=fs.readFileSync(f,'utf8');
if(!s.includes('__intmail')){
s=rep(s,'    /* __mysent:start',`    // __intmail:start  7 Dec 2026 - INTERNAL mail between Rugs Email users. Stored only in rm_internal; never sent to Gmail.
    if (p.action === "imSend" || p.action === "imList" || p.action === "imRead") {
      try {
        if (!globalThis.__rzIm) {
          await pool.query("create table if not exists public.rm_internal (id bigserial primary key, thread_id bigint, from_id text not null, to_ids text[] not null, subject text, body text not null, at timestamptz not null default now())");
          await pool.query("create table if not exists public.rm_internal_read (msg_id bigint not null, user_id text not null, primary key (msg_id, user_id))");
          await pool.query("create index if not exists rm_internal_thread on public.rm_internal (thread_id)");
          globalThis.__rzIm = true;
        }
        const me = String(u.id);
        if (p.action === "imList") {
          const r = await pool.query("select m.id, m.thread_id, m.from_id, m.to_ids, m.subject, m.body, m.at, (r.msg_id is not null or m.from_id = $1) as seen from public.rm_internal m left join public.rm_internal_read r on r.msg_id = m.id and r.user_id = $1 where m.from_id = $1 or $1 = any(m.to_ids) order by m.at desc limit 600", [me]);
          return out({ mails: r.rows });
        }
        if (p.action === "imRead") {
          const ids = (Array.isArray(p.ids) ? p.ids : []).map(Number).filter((n) => n > 0).slice(0, 200);
          if (ids.length) await pool.query("insert into public.rm_internal_read (msg_id, user_id) select x, $2 from unnest($1::bigint[]) x on conflict do nothing", [ids, me]);
          return out({ ok: true });
        }
        const body = String(p.body || "").trim().slice(0, 20000);
        if (body.length < 1) return out({ error: "Write something first" }, 400);
        let to = (Array.isArray(p.to) ? p.to : []).map(String);
        let tid = Number(p.threadId) || null, subject = String(p.subject || "").trim().slice(0, 200);
        if (tid) {
          const th = await pool.query("select from_id, to_ids, subject from public.rm_internal where thread_id = $1", [tid]);
          if (!th.rows.length) return out({ error: "That conversation was not found" }, 404);
          const part = new Set(); th.rows.forEach((x) => { part.add(x.from_id); (x.to_ids || []).forEach((y) => part.add(y)); });
          if (!part.has(me)) return out({ error: "You are not part of this conversation" }, 403);
          to = [...part].filter((x) => x !== me); subject = th.rows[0].subject || subject;
        }
        to = [...new Set(to)].filter((x) => x !== me).slice(0, 40);
        if (!to.length) return out({ error: "Choose who it is for" }, 400);
        const ok = await pool.query("select id::text id from public.rm_users where id::text = any($1) and active is not false", [to]);
        if (ok.rows.length !== to.length) return out({ error: "One of those people is not an active user" }, 400);
        const ins = await pool.query("insert into public.rm_internal (thread_id, from_id, to_ids, subject, body) values ($1,$2,$3,$4,$5) returning id", [tid, me, to, subject || "(no subject)", body]);
        const id = ins.rows[0].id;
        if (!tid) await pool.query("update public.rm_internal set thread_id = id where id = $1", [id]);
        return out({ ok: true, id, threadId: tid || id });
      } catch (e) { return out({ error: "Internal mail: " + e.message }, 500); }
    }
    // __intmail:end
    /* __mysent:start`);
fs.writeFileSync(f,s);}
f='../.tmp/email.html';s=fs.readFileSync(f,'utf8');
if(!s.includes('__intmail:start')){
const blk=`<script>/* __intmail:start */(function(){
var M=[],sel=[];
function nm(id){var p=who(id);return p?p.name:String(id)}
function ds(){var sc=document.createElement('div');sc.className='scrim';document.body.appendChild(sc);return sc}
function load(cb){api('imList',{}).then(function(r){M=r.mails||[];upBadge();if(cb)cb()}).catch(function(e){toast('Internal mail: '+e.message)})}
function unread(){return M.filter(function(m){return !m.seen}).length}
function upBadge(){var n=unread();document.querySelectorAll('.imbtn .imn').forEach(function(b){b.textContent=n?' ('+n+')':''})}
function threads(){var g={};M.forEach(function(m){(g[m.thread_id]=g[m.thread_id]||[]).push(m)});
 return Object.keys(g).map(function(k){var a=g[k].sort(function(x,y){return new Date(x.at)-new Date(y.at)});return{id:k,a:a,last:a[a.length-1]}}).sort(function(x,y){return new Date(y.last.at)-new Date(x.last.at)})}
function fmt(t){return new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
function pickPeople(box,onchg){
 box.innerHTML='<input type="text" class="imq" placeholder="Type a name..." style="width:100%"><div class="imsel" style="margin:4px 0;font-size:13px"></div><div class="imres" style="max-height:120px;overflow:auto"></div>';
 var q=box.querySelector('.imq'),res=box.querySelector('.imres'),ss=box.querySelector('.imsel');
 function drawSel(){ss.innerHTML=sel.map(function(id){return '<span class="tag" style="margin-right:4px">'+esc(nm(id))+' <a href="#" data-x="'+esc(id)+'" style="text-decoration:none">&times;</a></span>'}).join('');onchg&&onchg()}
 q.oninput=function(){var v=q.value.trim().toLowerCase();if(!v){res.innerHTML='';return}
  res.innerHTML=PEOPLE.filter(function(p){return p.active!==false&&p.id!==ME&&sel.indexOf(p.id)<0&&String(p.name||'').toLowerCase().indexOf(v)>=0}).slice(0,8).map(function(p){return '<button class="btn" style="display:block;width:100%;text-align:left" data-a="'+esc(p.id)+'">'+esc(p.name)+' <span style="color:var(--muted)">'+esc(p.role||'')+'</span></button>'}).join('')||'<div style="font-size:12.5px">No one found</div>'};
 res.onclick=function(e){var b=e.target.closest('[data-a]');if(!b)return;sel.push(b.dataset.a);q.value='';res.innerHTML='';drawSel()};
 ss.onclick=function(e){var x=e.target.closest('[data-x]');if(!x)return;e.preventDefault();sel=sel.filter(function(i){return i!==x.dataset.x});drawSel()};
 drawSel();
}
function compose(tid,subj){
 var sc=ds();sel=[];
 sc.innerHTML='<div class="dlg" role="dialog" aria-modal="true" style="max-width:520px;width:94vw;padding:16px"><h3 style="margin:0 0 8px">'+(tid?'Reply':'New internal mail')+'</h3>'
 +(tid?'':'<div class="fld"><label>To (people on Rugs Zone)</label><div id="imto"></div></div><div class="fld"><label for="imsub">Subject</label><input type="text" id="imsub" maxlength="200" style="width:100%"></div>')
 +'<div class="fld"><label for="imbody">Message</label><textarea id="imbody" rows="6" style="width:100%"></textarea></div>'
 +'<div style="text-align:right"><button class="btn" id="imc">Cancel</button> <button class="btn pri" id="imok">Send</button></div></div>';
 if(!tid)pickPeople(sc.querySelector('#imto'));
 sc.querySelector('#imc').onclick=function(){sc.remove()};
 sc.querySelector('#imok').onclick=function(){var b=sc.querySelector('#imok');b.disabled=true;b.textContent='Sending...';
  api('imSend',{to:sel,subject:tid?'':(sc.querySelector('#imsub').value||''),body:sc.querySelector('#imbody').value,threadId:tid||null})
  .then(function(){sc.remove();toast('Sent');load(function(){if(tid)openThread(tid);else panel()})}).catch(function(e){b.disabled=false;b.textContent='Send';toast(e.message)})};
 setTimeout(function(){var f=sc.querySelector('#imsub')||sc.querySelector('#imbody');f&&f.focus()},30);
}
function openThread(tid){
 var t=threads().filter(function(x){return x.id==tid})[0];if(!t)return;
 var sc=document.getElementById('imp')||ds();sc.id='imp';
 var unr=t.a.filter(function(m){return !m.seen}).map(function(m){return m.id});if(unr.length)api('imRead',{ids:unr}).then(function(){unr.forEach(function(i){M.forEach(function(m){if(m.id==i)m.seen=true})});upBadge()});
 sc.innerHTML='<div class="dlg" role="dialog" aria-modal="true" style="max-width:640px;width:96vw;max-height:90vh;overflow:auto;padding:16px"><h3 style="margin:0 0 8px">'+esc(t.a[0].subject||'')+'</h3>'
 +t.a.map(function(m){return '<div style="border:1px solid #ddd;border-radius:8px;padding:10px;margin:8px 0;background:'+(m.from_id==ME?'#eef5fc':'#fff')+'"><div style="font-size:12.5px;color:var(--muted)"><b>'+esc(nm(m.from_id))+'</b> to '+esc((m.to_ids||[]).map(nm).join(', '))+' &middot; '+esc(fmt(m.at))+'</div><div style="white-space:pre-wrap;margin-top:6px;font-size:14px">'+esc(m.body)+'</div></div>'}).join('')
 +'<div style="text-align:right"><button class="btn" id="imb">Back</button> <button class="btn pri" id="imr">Reply</button></div></div>';
 sc.querySelector('#imb').onclick=function(){panel()};sc.querySelector('#imr').onclick=function(){compose(t.id)};
}
function panel(){
 var sc=document.getElementById('imp')||ds();sc.id='imp';var T=threads();
 sc.innerHTML='<div class="dlg" role="dialog" aria-modal="true" aria-label="Internal mail" style="max-width:640px;width:96vw;max-height:90vh;overflow:auto;padding:16px"><h3 style="margin:0 0 8px">Internal mail <span style="font-size:12.5px;font-weight:400">(only inside Rugs Email - never sent outside)</span></h3>'
 +(T.length?T.map(function(t){var l=t.last,un=t.a.some(function(m){return !m.seen});return '<button class="btn" data-t="'+t.id+'" style="display:block;width:100%;text-align:left;margin:4px 0;'+(un?'font-weight:800':'')+'">'+esc(t.a[0].subject||'')+' <span style="color:var(--muted);font-weight:400">- '+esc(nm(l.from_id))+', '+esc(fmt(l.at))+(t.a.length>1?' ('+t.a.length+' mails)':'')+'</span></button>'}).join(''):'<p>No internal mail yet.</p>')
 +'<div style="text-align:right;margin-top:10px"><button class="btn" id="imx">Close</button> <button class="btn pri" id="imn">New internal mail</button></div></div>';
 sc.onclick=function(e){var b=e.target.closest('[data-t]');if(b)openThread(b.dataset.t)};
 sc.querySelector('#imx').onclick=function(){sc.remove()};sc.querySelector('#imn').onclick=function(){compose()};
}
window.rzInternalMail=function(){load(panel)};
function addBtn(){var n=document.querySelector('#folders .newmail');
 if(n&&!document.querySelector('#folders .imbtn')){var b=document.createElement('button');b.type='button';b.className='btn imbtn';b.style.cssText='width:100%;margin-top:6px;min-height:36px';b.innerHTML='\\u2709 New internal mail<span class="imn"></span>';b.onclick=function(){window.rzInternalMail()};n.insertAdjacentElement('afterend',b);upBadge()}}
setInterval(addBtn,1000);setTimeout(function(){if(typeof ME!=='undefined'&&ME)load()},6000);setInterval(function(){if(typeof ME!=='undefined'&&ME)load()},120000);
})();/* __intmail:end */</script>`;
s=s.replace(/\s*$/,'')+'\n'+blk+'\n';}
s=s.replace(/const APP_BUILD='[^']*'/,"const APP_BUILD='2026-12-07-6'");
fs.writeFileSync(f,s);console.log('ok');
