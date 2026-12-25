/* 25 Dec 2026 - Codex #147: a failed folder/status/owner save stays pending (not marked saved) and is retried;
   only a real refusal (4xx) reloads the server copy. Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed5')) { console.log('part 1 already patched'); } else {
const re1 = /function flushNow\(\)\{const ch=\[\];/;
const re2 = /ch\.push\(\{mailbox:t\.box,threadId:gidOf\(t\),patch,log:newH\.map\(h=>\(\{kind:h\.t,text:h\.txt\}\)\)\}\);metaSaved\[t\.id\]=j;t\._hn=t\.hist\.length\}\);/;
const re3 = /if\(ch\.length\)api\('meta',\{changes:ch\}\)\.catch\(e=>\{toast\('Not saved: '\+e\.message\);loadList\(true\)\.then\(render\)\.catch\(e=>logErr\(e\)\)\}\);/;
[re1, re2, re3].forEach(r => { if (!r.test(s)) throw new Error('anchor not found ' + r); });
s = s.replace(re1, () => "var FLT_N=0,FLT_T=null;/* __speed5 */\nfunction flushNow(){const ch=[],undo=[];");
s = s.replace(re2, () => "ch.push({mailbox:t.box,threadId:gidOf(t),patch,log:newH.map(h=>({kind:h.t,text:h.txt}))});undo.push({id:t.id,was:metaSaved[t.id],now:j,hn:t._hn||0});metaSaved[t.id]=j;t._hn=t.hist.length});");
s = s.replace(re3, () => "if(ch.length)api('meta',{changes:ch}).then(()=>{FLT_N=0}).catch(e=>{/* __speed5: not saved = still pending, never marked saved */" +
  "if(!e||!e.status||e.status>=500){undo.forEach(u=>{if(metaSaved[u.id]!==u.now)return;if(u.was===undefined)delete metaSaved[u.id];else metaSaved[u.id]=u.was;const t=T_(u.id);if(t)t._hn=u.hn});" +
  "FLT_N++;toast('Not saved yet ('+((e&&e.message)||'no connection')+') - your change is kept and will be tried again');clearTimeout(FLT_T);if(FLT_N<=8)FLT_T=setTimeout(flushNow,Math.min(60000,2000*Math.pow(2,FLT_N-1)))}" +
  "else{toast('Not saved: '+e.message);loadList(true).then(render).catch(e=>logErr(e))}});");
fs.writeFileSync(f, s); console.log('patched'); }
/* part 2: when the internet comes back, send what is still pending */
{ let t = fs.readFileSync(f, 'utf8');
  if (!t.includes('__speed5b')) {
    const a = "var FLT_N=0,FLT_T=null;/* __speed5 */";
    if (!t.includes(a)) throw new Error('part2 anchor');
    t = t.replace(a, () => a + "try{window.addEventListener('online',function(){FLT_N=0;/* __speed5b */try{flushNow()}catch(e){logErr(e)}})}catch(e){logErr(e)}");
    fs.writeFileSync(f, t); console.log('part 2 patched');
  } }
