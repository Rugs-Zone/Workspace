// 7 Dec 2026: Feedback / complaint button with screen capture -> Problems page. Server (list bundle) + app.
const fs=require('fs');
const rep=(s,a,b)=>{const c=s.split(a).length-1;if(c!==1)throw new Error('expected 1 of: '+a.slice(0,70)+' found '+c);return s.replace(a,b)};
let f='local-server/rugs-mail-list.bundle.mjs',s=fs.readFileSync(f,'utf8');
if(!s.includes('__fbshot')){
 s=rep(s,'const note = String(p.note || "").trim().slice(0, 300);',
 'const note = String(p.note || "").trim().slice(0, 1000);   /* __fbshot 7 Dec 2026: feedback + screenshot */\n      const shot = /^data:image\\/(jpeg|png);base64,[A-Za-z0-9+\\/=]+$/.test(String(p.shot || "")) && String(p.shot).length < 700000 ? String(p.shot) : null;\n      if (!globalThis.__rzShotCol) { try { await pool.query("alter table public.rm_reports add column if not exists shot text"); globalThis.__rzShotCol = true; } catch (e) {} }');
 s=rep(s,'"insert into public.rm_reports (user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id"',
 '"insert into public.rm_reports (user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by, shot) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id"');
 s=rep(s,'String(p.agent || "").slice(0, 200), s.switched_by || null]);','String(p.agent || "").slice(0, 200), s.switched_by || null, shot]);');
 s=rep(s,'"select id, user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by, at, done_at, done_by from public.rm_reports','"select id, user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by, at, done_at, done_by, (shot is not null) has_shot from public.rm_reports');
 s=rep(s,'    // __rzreport:end','    if (p.action === "reportShot") {\n      if (u.role !== "Admin") return out({ error: "Only an admin can see the screenshots" }, 403);\n      try { const r = await pool.query("select shot from public.rm_reports where id = $1", [Number(p.id) || 0]); return out({ shot: (r.rows[0] && r.rows[0].shot) || null }); } catch (e) { return out({ error: "Could not read it: " + e.message }, 500); }\n    }\n    // __rzreport:end');
 fs.writeFileSync(f,s);
}
f='../.tmp/email.html';s=fs.readFileSync(f,'utf8');
if(!s.includes('__fbshot:start')){
 s=rep(s,"+(r.gmail_thread_id?'<button class=\"btn\" data-rpopen=","+(r.has_shot?'<button class=\"btn\" data-rpshot=\"'+r.id+'\">\\ud83d\\udcf7 Screenshot</button> ':'')+(r.gmail_thread_id?'<button class=\"btn\" data-rpopen=");
 const blk=`<script>/* __fbshot:start */(function(){
var shot=null;
function dlgBox(){var sc=document.createElement('div');sc.className='scrim';sc.setAttribute('role','presentation');document.body.appendChild(sc);return sc}
function grab(cb){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){toast('This browser cannot capture the screen - just write your feedback');return cb(null)}
 navigator.mediaDevices.getDisplayMedia({video:true,preferCurrentTab:true}).then(function(st){
  var v=document.createElement('video');v.srcObject=st;v.muted=true;
  v.onloadedmetadata=function(){v.play().then(function(){setTimeout(function(){
   var w=v.videoWidth,h=v.videoHeight,k=Math.min(1,1400/w),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
   c.getContext('2d').drawImage(v,0,0,c.width,c.height);st.getTracks().forEach(function(t){t.stop()});
   var q=.7,d=c.toDataURL('image/jpeg',q);while(d.length>600000&&q>.3){q-=.1;d=c.toDataURL('image/jpeg',q)}cb(d)},300)})};
 }).catch(function(){toast('Screen capture was cancelled - you can still write your feedback');cb(null)});
}
function open(){
 shot=null;var sc=dlgBox();
 sc.innerHTML='<div class="dlg" role="dialog" aria-modal="true" aria-label="Complaint or feedback" style="max-width:480px;width:92vw;padding:18px"><h3 style="margin:0 0 8px">Complaint or feedback</h3>'
 +'<p style="font-size:13px;margin:0 0 8px">1. Click <b>Capture screen</b> and choose this tab - it takes a picture of what you see.<br>2. Write what is wrong or what you suggest.</p>'
 +'<button class="btn" id="fbcap" style="min-height:40px">\\ud83d\\udcf7 Capture screen</button> <span id="fbst" style="font-size:12.5px"></span>'
 +'<img id="fbimg" alt="" style="display:none;max-width:100%;max-height:180px;margin:8px 0;border:1px solid #ccc;border-radius:6px">'
 +'<div class="fld"><label for="fbtxt">Your complaint, feedback or suggestion</label><textarea id="fbtxt" rows="4" maxlength="1000" style="width:100%"></textarea></div>'
 +'<div style="text-align:right"><button class="btn" id="fbc">Cancel</button> <button class="btn pri" id="fbok">Send to the admin</button></div></div>';
 var g=function(i){return sc.querySelector('#'+i)};
 g('fbc').onclick=function(){sc.remove()};
 g('fbcap').onclick=function(){sc.style.visibility='hidden';setTimeout(function(){grab(function(d){sc.style.visibility='';if(d){shot=d;g('fbimg').src=d;g('fbimg').style.display='block';g('fbst').textContent='Captured'}})},150)};
 g('fbok').onclick=function(){var n=(g('fbtxt').value||'').trim();if(n.length<3){toast('Please write a line first');return}
  var b=g('fbok');b.disabled=true;b.textContent='Sending\\u2026';
  api('report',{note:'[Feedback] '+n,page:repWhere(),build:APP_BUILD,agent:String(navigator.userAgent||'').slice(0,200),shot:shot})
  .then(function(){sc.remove();toast('Thank you - the admin has it')}).catch(function(e){b.disabled=false;b.textContent='Send to the admin';toast('Could not send it: '+e.message)})};
 setTimeout(function(){g('fbtxt').focus()},30);
}
function addBtn(){var tb=document.querySelector('header.top .tb'),bell=document.getElementById('bell');
 if(tb&&bell&&!document.getElementById('hdrFb')){var b=document.createElement('button');b.type='button';b.id='hdrFb';b.className='ib';b.title='Complaint or feedback';b.setAttribute('aria-label',b.title);b.textContent='\\ud83d\\udcac';b.onclick=open;tb.insertBefore(b,bell)}}
setInterval(addBtn,1500);window.rzFeedback=open;
document.addEventListener('click',function(e){var d=e.target.closest&&e.target.closest('[data-rpshot]');if(!d)return;
 api('reportShot',{id:Number(d.dataset.rpshot)}).then(function(r){if(!r.shot){toast('No screenshot');return}var sc=dlgBox();sc.innerHTML='<div class="dlg" style="max-width:92vw;padding:12px"><img src="'+r.shot+'" style="max-width:100%;max-height:80vh"><div style="text-align:right;margin-top:8px"><button class="btn" id="fbx">Close</button></div></div>';sc.querySelector('#fbx').onclick=function(){sc.remove()}}).catch(function(e){toast(e.message)})});
})();/* __fbshot:end */</script>`;
 s=s.replace(/\s*$/,'')+'\n'+blk+'\n';
}
s=s.replace(/const APP_BUILD='[^']*'/,"const APP_BUILD='2026-12-07-4'");
fs.writeFileSync(f,s);console.log('ok');
