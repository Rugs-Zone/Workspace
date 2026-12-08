/* 8 Dec 2026: Focused / Other chips in the Inbox (Outlook style). VIEW ONLY: a last wrapper on listRows hides the rows of the other tab; no mail is moved, no counts, owners or rules change. Other = no-reply / newsletter / notification senders or an unsubscribe link; a person can move a sender (button in the command bar), remembered in this browser. Idempotent (__focother). */
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
if(s.includes('__focother:start')){console.log('already patched');process.exit(0)}
const blk=`<script>/* __focother:start */(function(){
var FOC='all',CNT={f:0,o:0},OVK='rz-foc-ov',TK='rz-foc-tab';
try{var sv=localStorage.getItem(TK);if(sv==='focused'||sv==='other')FOC=sv}catch(e){logErr(e)}
function ov(){try{return JSON.parse(localStorage.getItem(OVK)||'{}')||{}}catch(e){logErr(e);return {}}}
function lastMsg(t){var m=t&&t.msgs;return m&&m.length?m[m.length-1]:null}
function sender(t){var m=lastMsg(t);return String((m&&m.email)||t.email||'').toLowerCase()}
var RX=/(^|[^a-z])(no-?reply|do-?not-?reply|notifications?|newsletter|mailer|mailer-daemon|postmaster|bounce|bounces|alerts?|marketing-?mail|updates)([^a-z]|$)/;
function isOther(t){var e=sender(t),o=ov()[e];if(o==='f')return false;if(o==='o')return true;
 var loc=e.split('@')[0]||'';if(RX.test(loc))return true;
 var m=lastMsg(t),txt=String((m&&(m.raw||m.body))||'').slice(0,6000).toLowerCase();return txt.indexOf('unsubscribe')>=0&&!(m&&m.ours)}
var _lr=listRows;listRows=function(){var r=_lr.apply(this,arguments);
 try{if(!(view&&view.type==='box'&&view.folder==='inbox'))return r;var q=document.getElementById('q');if(q&&q.value.trim())return r;
  var o=0;r.forEach(function(t){if(isOther(t))o++});CNT.o=o;CNT.f=r.length-o;
  if(FOC==='focused')return r.filter(function(t){return !isOther(t)});if(FOC==='other')return r.filter(isOther)}catch(e){logErr(e)}
 return r};
function chips(){var seg=document.querySelector('.seg');if(!seg||!(view&&view.type==='box'&&view.folder==='inbox'))return;
 var have=seg.querySelector('[data-foc="focused"]');
 if(!have){var first=seg.querySelector('[data-filt="all"]');if(!first)return;
  ['focused','other'].forEach(function(k){var b=document.createElement('button');b.type='button';b.className='chip';b.dataset.foc=k;first.insertAdjacentElement('afterend',b)});
  seg.insertBefore(seg.querySelector('[data-foc="focused"]'),first.nextSibling);seg.insertBefore(seg.querySelector('[data-foc="other"]'),seg.querySelector('[data-foc="focused"]').nextSibling)}
 seg.querySelectorAll('[data-foc]').forEach(function(b){var k=b.dataset.foc;b.textContent=(k==='focused'?'Focused ':'Other ')+(k==='focused'?CNT.f:CNT.o);b.setAttribute('aria-pressed',String(FOC===k))});
 var a=seg.querySelector('[data-filt="all"]');if(a&&FOC!=='all')a.setAttribute('aria-pressed','false')}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-foc]');
 if(b){FOC=b.dataset.foc;try{localStorage.setItem(TK,FOC)}catch(x){logErr(x)}try{render()}catch(x){logErr(x)}return}
 var c=e.target.closest&&e.target.closest('[data-filt]');if(c&&FOC!=='all'){FOC='all';try{localStorage.setItem(TK,'all')}catch(x){logErr(x)}}},true);
var _rd=render;render=function(){var r=_rd.apply(this,arguments);try{chips()}catch(e){logErr(e)}return r};
function btn(){var bar=document.getElementById('rzCmd');if(!bar)return;var b=document.getElementById('rzFocBtn');
 var t=typeof openId!=='undefined'&&openId&&T_(openId);
 if(!b){b=document.createElement('button');b.type='button';b.id='rzFocBtn';b.style.cssText='display:none';bar.appendChild(b);
  b.addEventListener('click',function(){var t2=openId&&T_(openId);if(!t2)return;var e=sender(t2);if(!e)return;var m=ov();m[e]=isOther(t2)?'f':'o';
   try{localStorage.setItem(OVK,JSON.stringify(m))}catch(x){logErr(x)}try{toast('Sender moved to '+(m[e]==='o'?'Other':'Focused'))}catch(x){logErr(x)}try{render()}catch(x){logErr(x)}})}
 if(t&&sender(t)){b.style.display='';b.textContent=isOther(t)?'Move to Focused':'Move to Other'}else b.style.display='none'}
setInterval(function(){try{btn()}catch(e){logErr(e)}},800);
})();/* __focother:end */</script>`;
fs.writeFileSync(f,s+"\n"+blk+"\n");console.log('patched');
