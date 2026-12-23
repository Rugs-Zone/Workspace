// 23 Dec 2026, bug 50: a new reply was thrown away while a change of mine to that conversation was not saved yet, because
// all three list paths kept the old conversation whole. Now the server's copy is taken and only my unsaved fields, notes
// and unsent mails are put back on top of it.
// node server/mailapp-b64.js decode && node server/patch-reply-arrives-50.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-2"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__keepmine50")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("/* a short fingerprint of what the server sent", `/* __keepmine50 23 Dec 2026: t is fresh from the server, o is the copy on screen. Puts what I have not saved yet on t and
   returns what the server has, so only my own change is saved. A new mail stays unread. Adds no copy of any mail. */
const MKEY={dept_id:'dept',owner_id:'owner',status:'status',promise:'promise',due_at:'due',flagged:'flag',folder:'folder',prev_folder:'prev',unread:'unread',pinned:'pinned',snooze_until:'snooze',remind_at:'remind',cats:'cats',topic:'label',topic_ai:'ai'};
function keepMine(t,o){const srv=JSON.stringify(metaOf(t));
 if(!o||!(myPending(o)||o.hist.length>(o._hn||0)))return srv;
 const was=metaSaved[o.id]?JSON.parse(metaSaved[o.id]):null,now=metaOf(o),more=t.msgs.some(m=>!o.msgs.some(x=>x.gid===m.gid));
 if(was)for(const k in now)if(JSON.stringify(now[k])!==JSON.stringify(was[k])&&!(k==='unread'&&more))t[MKEY[k]]=o[MKEY[k]];
 t._hn=t.hist.length;t.hist=t.hist.concat(o.hist.slice(o._hn||0));
 o.msgs.forEach(m=>{if(!m.gid&&(m.sending||m.failed))t.msgs.push(m)});
 return srv}
/* a short fingerprint of what the server sent`);
/* full reload */
rep("if(o&&o!==t&&!o._local&&!o._cache&&((o.hist.length>(o._hn||0))||(metaSaved[t.id]&&myPending(o)))){out[i]=o;delete ms[t.id]}}",
    "if(o&&o!==t&&!o._local&&!o._cache&&metaSaved[t.id])ms[t.id]=keepMine(t,o)}");
/* the 15-second check */
rep("  if(old&&(myPending(old)||(old.hist.length>(old._hn||0))))return;   // my change is still saving\n", "");
rep("if(!full&&ins(t)>ins(old))newMail++;", "if(!full&&ins(t)>ins(old))newMail++;\n  const srv=keepMine(t,old);");
rep("metaSaved[id]=JSON.stringify(metaOf(t));t._rs=rowSig(", "metaSaved[id]=srv;t._rs=rowSig(");
/* older mail and search */
rep("if(!o||o._local||nl<=o.last||myPending(o))return;", "if(!o||o._local||nl<=o.last)return;");
rep("if(t0.msgs.length>=o.msgs.length){S.threads[have.get(id)]=t0;metaSaved[id]=JSON.stringify(metaOf(t0));n++;",
    "if(t0.msgs.length>=o.msgs.length){metaSaved[id]=keepMine(t0,o);S.threads[have.get(id)]=t0;n++;");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
