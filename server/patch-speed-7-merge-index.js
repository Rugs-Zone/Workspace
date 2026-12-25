/* 25 Dec 2026 - Codex #131: the catch-up merge searched the whole mailbox for every returned row (1,000,500 comparisons
   for 1,000 rows). One id -> position map is built once. Patches .tmp/email.html. */
const fs = require('fs'); const f = '.tmp/email.html';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__speed7')) { console.log('already patched'); process.exit(0); }
const a = "r.threads.forEach(row=>{const home=bd[String(row.mailbox).toLowerCase()];if(!home)return;const id=home+':'+row.gmail_thread_id;";
const b = "const ex=S.threads.findIndex(t=>t.id===id),old=ex>=0?S.threads[ex]:null;";
const c = " }else S.threads.push(t);\n  metaSaved[id]=srv;t._rs=";
const norm = x => x;
let CR = s.includes('\r\n'); if (CR) s = s.split('\r\n').join('\n');
[a, b, c].forEach(x => { if (s.split(x).length !== 2) throw new Error('anchor not unique/found: ' + x.slice(0, 60)); });
s = s.replace(a, () => "const ix7=new Map();S.threads.forEach((t,i)=>{if(!ix7.has(t.id))ix7.set(t.id,i)});/* __speed7 */\n " + a);
s = s.replace(b, () => "const ex=ix7.has(id)?ix7.get(id):-1,old=ex>=0?S.threads[ex]:null;");
s = s.replace(c, () => " }else{S.threads.push(t);ix7.set(id,S.threads.length-1)}\n  metaSaved[id]=srv;t._rs=");
fs.writeFileSync(f, CR ? s.split('\n').join('\r\n') : s); console.log('patched');
