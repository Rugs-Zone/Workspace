// 22 Dec 2026: (1) since R51 my own read mark differs from the team's value; the mail check took that for "my change is still saving"
// and threw away every new reply in a conversation I had read. Read / unread is now left out of that comparison (it is never saved this way).
// (2) a conversation the server sends again with nothing changed (it re-sends the last 5 s) no longer causes a redraw.
// node server/mailapp-b64.js decode && node server/patch-poll-readmark.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-22-1"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__readmark")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("let _fullP=null;\n", `/* __readmark 22 Dec 2026: is a change of mine to t still being saved? Read / unread does not count: it is per person (R51) */
const _noUr=s=>String(s||'').replace(/"unread":(true|false),?/,'');
const myPending=t=>!metaSaved[t.id]||_noUr(metaSaved[t.id])!==_noUr(JSON.stringify(metaOf(t)));
/* a short fingerprint of what the server sent plus what is saved, so the same answer twice is not drawn twice */
function rowSig(row,ms,ac,id){const s=JSON.stringify([{...row,updated_at:0},ms,ac])+_noUr(metaSaved[id]);let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33^c)|0;b=(b*31+c)|0}return s.length+':'+a+':'+b}
let _fullP=null;
`);
rep("(metaSaved[t.id]&&metaSaved[t.id]!==JSON.stringify(metaOf(o)))", "(metaSaved[t.id]&&myPending(o))");
rep("if(old&&(metaSaved[id]!==JSON.stringify(metaOf(old))||(old.hist.length>(old._hn||0))))return;   // my change is still saving\n  const k=row.mailbox+'|'+row.gmail_thread_id,t=",
    "if(old&&(myPending(old)||(old.hist.length>(old._hn||0))))return;   // my change is still saving\n  const k=row.mailbox+'|'+row.gmail_thread_id;if(old&&old._rs&&!old._cache&&old._rs===rowSig(row,by[k]||[],ac[k]||[],id))return;   // nothing new in it\n  const t=");
rep("  metaSaved[id]=JSON.stringify(metaOf(t));changed++});\n return{newMail", "  metaSaved[id]=JSON.stringify(metaOf(t));t._rs=rowSig(row,by[k]||[],ac[k]||[],id);changed++});\n return{newMail");
rep("nl<=o.last||metaSaved[id]!==JSON.stringify(metaOf(o)))return;", "nl<=o.last||myPending(o))return;");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
