/* 25 Dec 2026 - Codex #139, #146, #145: read marks are sent in acknowledged chunks and kept until the server confirms.
   Page: patches .tmp/email.html.  Server: server/local-server/server.mjs (myRead = one bulk statement per chunk). */
const fs = require('fs');
let s = fs.readFileSync('.tmp/email.html', 'utf8');
if (!s.includes('__speed3')) {
  const re = /function push\(t,u\)\{var k=key\(t\);R\[k\]=\{at:Date\.now\(\),u:!!u\};Q\[k\]=\{mailbox:String\(t\.box\|\|''\)\.toLowerCase\(\),tid:gidOf\(t\),unread:!!u\};\r?\n clearTimeout\(qT\);qT=setTimeout\(function\(\)\{var items=Object\.keys\(Q\)\.map\(function\(k\)\{return Q\[k\]\}\);Q=\{\};if\(items\.length\)api\('myRead',\{items:items\}\)\.catch\(function\(e\)\{logErr\(e\)\}\)\},800\)\}/;
  if (!re.test(s)) throw new Error('push anchor not found');
  s = s.replace(re, () =>
`/* __speed3 (25 Dec 2026, Codex #139/#146): a mark stays in Q until the server says it saved it. Sent in chunks of 200;
   a failed or short answer keeps the marks and tries again later (2 s, 4 s ... 60 s) and when the internet comes back. */
var QB=false,QF=0;
function flushQ(){clearTimeout(qT);qT=null;if(QB)return;var ks=Object.keys(Q);if(!ks.length)return;
 var take=ks.slice(0,200),objs=take.map(function(k){return Q[k]});QB=true;
 var owner=OWNER;
 api('myRead',{items:objs}).then(function(r){QB=false;
  var ok=r&&r.ok&&(r.skipped||r.saved>=objs.length);
  if(owner!==OWNER)return;
  if(ok){QF=0;take.forEach(function(k,i){if(Q[k]===objs[i])delete Q[k]});if(Object.keys(Q).length)qT=setTimeout(flushQ,50)}
  else retry()
 }).catch(function(e){QB=false;logErr(e);if(owner===OWNER)retry()})}
function retry(){QF=Math.min(QF+1,6);clearTimeout(qT);qT=setTimeout(flushQ,Math.min(60000,1000*Math.pow(2,QF)))}
try{window.addEventListener('online',function(){QF=0;if(Object.keys(Q).length)flushQ()})}catch(e){logErr(e)}
window.rzReadsPending=function(){return Object.keys(Q).length};
function push(t,u){var k=key(t);R[k]={at:Date.now(),u:!!u};Q[k]={mailbox:String(t.box||'').toLowerCase(),tid:gidOf(t),unread:!!u};
 clearTimeout(qT);qT=setTimeout(flushQ,800)}`);
  fs.writeFileSync('.tmp/email.html', s); console.log('page patched');
} else console.log('page already patched');

const sf = 'server/local-server/server.mjs';
let v = fs.readFileSync(sf, 'utf8');
if (!v.includes('__speed3')) {
  const re = /for \(const x of items\) await pool\.query\(`insert into public\.rm_reads \(user_id, mailbox, tid, at, u\) values \(\$1, lower\(\$2\), \$3, now\(\), \$4\)\r?\n\s+on conflict \(user_id, mailbox, tid\) do update set at = now\(\), u = excluded\.u`, \[me\.id, String\(x\.mailbox\), String\(x\.tid\), !!x\.unread\]\);/;
  if (!re.test(v)) throw new Error('server anchor not found');
  v = v.replace(re, () =>
`/* __speed3 (25 Dec 2026): one statement for the whole chunk instead of one call per mark; last mark per mail wins */
        const uniq = new Map();
        for (const x of items) uniq.set(String(x.mailbox).toLowerCase() + "\u0001" + String(x.tid), x);
        const arr = [...uniq.values()];
        if (arr.length) await pool.query(\`insert into public.rm_reads (user_id, mailbox, tid, at, u)
          select $1, lower(m), t, now(), u from unnest($2::text[], $3::text[], $4::boolean[]) as q(m, t, u)
          on conflict (user_id, mailbox, tid) do update set at = now(), u = excluded.u\`,
          [me.id, arr.map((x) => String(x.mailbox)), arr.map((x) => String(x.tid)), arr.map((x) => !!x.unread)]);`);
  fs.writeFileSync(sf, v); console.log('server patched');
} else console.log('server already patched');
