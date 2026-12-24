// 24 Dec 2026, bug 73: a loaded conversation was updated only if its newest time moved, so a recovered older mail was dropped.
// node server/mailapp-b64.js decode && node server/patch-older-mail-73.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-4"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__old73")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); s = s.replace(a, () => b); };
rep("if(!o||o._local||nl<=o.last)return;const k0=row.mailbox+'|'+row.gmail_thread_id,",
    "if(!o||o._local)return;const k0=row.mailbox+'|'+row.gmail_thread_id;/* __old73: a mail we do not have yet, whatever its date */if(nl<=o.last&&!(by[k0]||[]).some(m=>!o.msgs.some(x=>x.gid===m.gmail_id)))return;const ");
rep("if(openMsgs[id]&&t0.msgs.length>o.msgs.length)for(let _j=", "if(openMsgs[id]&&nl>o.last&&t0.msgs.length>o.msgs.length)for(let _j=");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
