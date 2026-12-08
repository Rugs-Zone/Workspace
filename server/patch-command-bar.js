/* 8 Dec 2026: Outlook-style command bar (New mail, Delete, Archive, Reply, Reply all, Forward, Done, Flag, Unread, Snooze) in a fixed place under the header. It only presses the app's own keyboard shortcuts / buttons, so every permission rule is unchanged. Idempotent (__cmdbar). */
const fs=require('fs');const f=process.argv[2];let s=fs.readFileSync(f,'utf8');
if(s.includes('__cmdbar:start')){console.log('already patched');process.exit(0)}
const blk=`<script>/* __cmdbar:start */(function(){
var st=document.createElement('style');st.textContent='#rzCmd{flex:0 0 auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 12px;background:var(--surface,#fff);border-bottom:1px solid var(--line,#d6d3d1)}#rzCmd button{font:inherit;font-size:13px;font-weight:600;min-height:32px;padding:4px 10px;border:1px solid #c8c6c4;background:#f7f6f5;color:#1b1a19;border-radius:6px;cursor:pointer;white-space:nowrap}#rzCmd button:hover{background:#ece9e7}#rzCmd button:focus-visible{outline:2px solid #0f6cbd;outline-offset:1px}#rzCmd .nm{background:#ff5a0a;border-color:#ff5a0a;color:#fff}#rzCmd .nm:hover{background:#e04e05}#rzCmd .sp{width:1px;height:20px;background:#c8c6c4}@media(max-width:700px){#rzCmd{display:none}}[data-theme=dark] #rzCmd button,.dark #rzCmd button{background:#3a3938;color:#f2eeeb;border-color:#666}';document.head.appendChild(st);
var KEY={del:'Delete',arc:'e',rep:'r',all:'R',fwd:'f',done:'d',flag:'s',unr:'u'};
function press(k){document.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true}))}
function need(){if(!(typeof openId!=='undefined'&&openId)){try{toast('Open a mail first')}catch(e){logErr(e)}return false}return true}
function bar(){var b=document.getElementById('rzCmd'),sh=document.querySelector('.shell');if(!sh)return;
 if(!b){b=document.createElement('div');b.id='rzCmd';b.setAttribute('role','toolbar');b.setAttribute('aria-label','Mail actions');
  b.innerHTML='<button type="button" class="nm" data-c="new">New mail</button><span class="sp"></span><button type="button" data-c="del">Delete</button><button type="button" data-c="arc">Archive</button><button type="button" data-c="done">Done</button><span class="sp"></span><button type="button" data-c="rep">Reply</button><button type="button" data-c="all">Reply all</button><button type="button" data-c="fwd">Forward</button><span class="sp"></span><button type="button" data-c="flag">Flag</button><button type="button" data-c="unr">Unread</button><button type="button" data-c="snz">Snooze</button>';
  b.addEventListener('click',function(e){var x=e.target.closest('button[data-c]');if(!x)return;var c=x.dataset.c;
   if(c==='new'){var n=document.querySelector('[data-compose]');if(n)n.click();return}
   if(!need())return;
   if(c==='snz'){var z=document.querySelector('[data-xsnz]');if(z)z.click();else try{toast('Snooze is in the mail menu')}catch(e2){logErr(e2)}return}
   press(KEY[c])});
  sh.parentNode.insertBefore(b,sh)}
 if(!document.getElementById('rzTabs'))b.style.display=(typeof app!=='undefined'&&app==='mail')?'':'none'}
setInterval(function(){try{bar()}catch(e){logErr(e)}},700);
})();/* __cmdbar:end */</script>`;
s=s+"\n"+blk+"\n";fs.writeFileSync(f,s);console.log('patched');
