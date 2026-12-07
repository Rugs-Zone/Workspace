// 7 Dec 2026: after a manager replies, a pop-up asks which team members should also get the
// conversation in their Inbox. Server half: patch-share-mail-server.js (action shareMsg).
const fs = require('fs');
const f = process.argv[2] || '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__sharemail:start')) { console.log('already patched'); process.exit(0); }
const block = String.raw`
<script>/* __sharemail:start 7 Dec 2026 - server/patch-share-mail-app.js */
(function(){
function SH(){try{var v=S.settings&&S.settings.shared_msgs;return v&&typeof v==='object'?v:{}}catch(e){return{}}}
function skey(t){return String(t.box||'').toLowerCase()+'|'+gidOf(t)}
function entry(t){try{return SH()[skey(t)]||null}catch(e){return null}}
function toMe(t){var e=entry(t);return !!(e&&Array.isArray(e.to)&&e.to.indexOf(ME)>=0)}
var SHV=0;function shHash(){var n=0,v=SH();for(var k in v){n=(n*31+k.length+((v[k]&&v[k].to)?v[k].to.length:0))|0}return n}
/* the caches hang off mailFp(): a share changes what is shown without changing the mail */
try{var _mfS=mailFp;mailFp=function(){return ((_mfS.apply(this,arguments)|0)*31+shHash()+SHV)|0}}catch(e){logErr(e)}
/* a conversation shared WITH ME is visible to me, whoever owns it. Nothing else changes: the owner
   stays, and it is not in Needs owner / My work because of this. */
try{var _smS=seeMine;seeMine=function(t){if(t&&toMe(t))return true;return _smS.apply(this,arguments)}}catch(e){logErr(e)}
/* the row says who shared it */
try{var _rhS=rowHTML;rowHTML=function(t){var h=_rhS.apply(this,arguments);
 try{if(t&&t.id&&toMe(t)&&h.indexOf('sharedby')<0){var e=entry(t),p=who(e.by);
  h=h.replace('<div class="tags">','<div class="tags"><span class="tag t-asg sharedby" title="'+esc(p?p.name:'A manager')+' shared this conversation with you">↳ Shared by '+esc(p?p.name.split(' ')[0]:'a manager')+'</span>')}}catch(x){logErr(x)}
 return h}}catch(e){logErr(e)}
/* other people's shares arrive every 3 minutes */
setInterval(function(){try{if(!window.__liveReady||document.hidden)return;
 api('getSetting',{key:'shared_msgs'}).then(function(r){if(r&&r.value&&typeof r.value==='object'){S.settings=S.settings||{};S.settings.shared_msgs=r.value;SHV++;try{render()}catch(e){logErr(e)}}}).catch(function(){})}catch(e){logErr(e)}},180000);

function team(t){return PEOPLE.filter(function(p){return p.dept===t.dept&&p.active!==false&&p.id!==ME&&p.role!=='Admin'})}
function close(sc){try{sc.remove()}catch(e){}}
function ask(t){
 var me=who(ME);if(!me||['Manager','Lead'].indexOf(me.role)<0||!t||!t.id||String(t.id).indexOf(':')<0||t._local)return;
 var list=team(t);if(!list.length)return;
 var already=(entry(t)&&entry(t).to)||[];
 var sc=document.createElement('div');sc.className='scrim';sc.setAttribute('role','presentation');
 var h='<div class="dlg" role="dialog" aria-modal="true" aria-label="Share this mail" style="max-width:440px;width:92vw;padding:18px">'
  +'<h3 style="margin:0 0 4px;font-size:16px">Show this mail to team members?</h3>'
  +'<p style="margin:0 0 10px;font-size:13px;color:var(--mut,#555)">The ones you tick get a copy in their Inbox, tagged “Shared by '+esc(me.name.split(' ')[0])+'”. The owner does not change.</p>'
  +'<label style="display:flex;gap:8px;align-items:center;padding:6px 0;font-weight:700;font-size:13px"><input type="checkbox" id="shAll"> Select all</label>'
  +'<div style="max-height:46vh;overflow:auto;border-top:1px solid var(--line,#ddd);border-bottom:1px solid var(--line,#ddd);padding:4px 0">';
 list.forEach(function(p,i){h+='<label style="display:flex;gap:8px;align-items:center;padding:7px 0;font-size:14px;min-height:36px"><input type="checkbox" class="shP" value="'+esc(p.id)+'"'+(already.indexOf(p.id)>=0?' checked disabled':'')+'> <span>'+esc(p.name)+'</span>'+(already.indexOf(p.id)>=0?'<span style="color:var(--mut,#666);font-size:12px">already shared</span>':'')+'</label>'});
 h+='</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button type="button" class="btn" id="shNo" style="min-height:40px">Not now</button><button type="button" class="btn primary" id="shGo" style="min-height:40px">Share</button></div></div>';
 sc.innerHTML=h;document.body.appendChild(sc);
 var all=sc.querySelector('#shAll');all.onchange=function(){sc.querySelectorAll('.shP:not(:disabled)').forEach(function(c){c.checked=all.checked})};
 sc.querySelector('#shNo').onclick=function(){close(sc)};
 sc.addEventListener('keydown',function(e){if(e.key==='Escape')close(sc)});
 sc.addEventListener('click',function(e){if(e.target===sc)close(sc)});
 sc.querySelector('#shGo').onclick=function(){
  var ids=[].map.call(sc.querySelectorAll('.shP:checked:not(:disabled)'),function(c){return c.value});
  if(!ids.length){toast('Tick at least one person, or press Not now');return}
  var b=sc.querySelector('#shGo');b.disabled=true;b.textContent='Sharing…';
  api('shareMsg',{mailbox:t.box,threadId:gidOf(t),to:ids}).then(function(r){
   S.settings=S.settings||{};if(r&&r.shared)S.settings.shared_msgs=r.shared;SHV++;close(sc);try{render()}catch(e){logErr(e)}
   toast('Shared with '+ids.length+' team member'+(ids.length>1?'s':''))})
  .catch(function(er){b.disabled=false;b.textContent='Share';toast('Not shared: '+(er&&er.message||er))})};
 setTimeout(function(){var c=sc.querySelector('.shP:not(:disabled)');if(c)c.focus()},0)}
/* after a manager sends a reply */
try{var _srS=sendReply;sendReply=function(t,txt,p,dv,fwd){var r=_srS.apply(this,arguments);
 try{if(!fwd&&t)setTimeout(function(){ask(t)},600)}catch(e){logErr(e)}return r}}catch(e){logErr(e)}
window.rzShareAsk=ask;
})();
</script>
`;
s = s.replace(/\s*$/, '\n') + block;
s = s.replace("const APP_BUILD='2026-12-04-12';", "const APP_BUILD='2026-12-07-1';");
fs.writeFileSync(f, s);
console.log('app share patched');
