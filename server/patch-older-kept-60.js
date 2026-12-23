// 23 Dec 2026, bug 60: older mail loaded by scrolling or search vanished at the next full reload, which brings only the
// newest conversations. Loaded conversations older than everything in that answer are now kept (memory caps unchanged).
// node server/mailapp-b64.js decode && node server/patch-older-kept-60.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-3"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__older60")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("  Object.assign(metaSaved,ms);S.threads=out;return{newMail,changed,n:rows.length}}",
`  /* __older60: the answer is only the newest conversations - it says nothing about older ones I have loaded */
  if(rows.length){const oldest=rows.reduce((n,r)=>Math.min(n,Date.parse(r.last_msg_at)||0),Infinity);
   prev.forEach((o,id)=>{if(!seen.has(id)&&!o._local&&!o._cache&&o.last<oldest&&bd[String(o.box).toLowerCase()])out.push(o)})}
  Object.assign(metaSaved,ms);S.threads=out;return{newMail,changed,n:rows.length}}`);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
