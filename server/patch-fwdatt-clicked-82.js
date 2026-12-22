// 22 Dec 2026 bug #82: "Forward as attachment" could attach a different mail from the one chosen.
// Cause: the menu (right-click, Shift+F10, or a mail's own More button) passed only the conversation, so the
// latest mail was always attached.
// Fix: the menu remembers which mail it was opened on, loads that mail's full text and attaches it. If it cannot
// be found or loaded, nothing is attached. A row with no single mail behind it still attaches the latest one.
// Usage: node server/patch-fwdatt-clicked-82.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__att82')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("function cmOpen(t,x,y,row){cmClose();_cmT=t;_cmBack=row;",
    "let _cmM=null;/* __att82: the mail the menu was opened on */\nfunction cmMail(t,row){try{if(!row)return null;let mi=row.getAttribute('data-mi');if(mi==null){const a=row.closest&&row.closest('article.mail');if(a)mi=String(a.id).split('-').pop()}return mi==null||mi===''?null:(t.msgs||[])[+mi]||null}catch(e){logErr(e);return null}}\nfunction cmOpen(t,x,y,row){cmClose();_cmT=t;_cmBack=row;_cmM=cmMail(t,row);");
rep("else if(a==='fwdatt')fwdAsAtt(t);",
    "else if(a==='fwdatt'){const w=_cmM;if(w)withAll(t,()=>fwdAsAtt(T_(t.id)||t,w));else fwdAsAtt(t)}");
rep("function fwdAsAtt(t){", "function fwdAsAtt(t,want){");
rep("const m=t.msgs[t.msgs.length-1];\n let f;",
    "let m=t.msgs[t.msgs.length-1];\n if(want){m=t.msgs.find(x=>x===want||(!!want.gid&&x.gid===want.gid));\n  if(!m){toast('That mail is no longer here - nothing was attached');return}\n  if(m.light&&m.gid){toast('The full mail could not be loaded - nothing was attached. Try again.');return}}\n let f;");
fs.writeFileSync(f, s); console.log('patched #82');
