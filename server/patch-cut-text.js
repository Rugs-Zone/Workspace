// 23 Dec 2026: mail text was shown cut. A list refresh carries only a 300-character preview of each mail, and mapRow put it
// over text that was already on screen (older mails, the saved copy, a mail just sent). Seen since 22 Dec, when read
// conversations began to refresh again. Loaded text is now kept, and a new reply in the open conversation is fetched in full.
// node server/mailapp-b64.js decode && node server/patch-cut-text.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-1"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__keeptext")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("prev=old?.msgs.find(x=>x.gid===m.gmail_id)||RAWC[m.gmail_id];\n",
    "prev=old?.msgs.find(x=>x.gid===m.gmail_id)||RAWC[m.gmail_id];\n  /* __keeptext 23 Dec 2026: the list sends only a preview - never put it over text the app already has */\n  const longer=!!prev&&!prev.full&&String(prev.body||'').length>String(m.body_text||'').trim().length,mine=!!prev&&!prev.full&&(longer||!!prev.html);\n");
rep("body:(prev?.full?prev.body:(m.body_text||'')).trim()", "body:(prev?.full||longer?prev.body:(m.body_text||'')).trim()");
rep("sig:out?'':sigFromText(m.body_text),by,ours:out", "sig:mine?prev.sig||'':out?'':sigFromText(m.body_text),...(prev?.html?{html:prev.html}:{}),...(prev&&!prev.full&&prev.light?{light:true}:{}),by,ours:out");
rep("mapRow(row,by[k]||[],ac[k]||[],null,home);if(!t.msgs.length)continue;", "mapRow(row,by[k]||[],ac[k]||[],prev.get(id)||null,home);if(!t.msgs.length)continue;");
rep("if(t&&openBefore!=null&&t.msgs.length>openBefore)newInOpenBanner()}", "if(t&&openBefore!=null&&t.msgs.length>openBefore){liveOpen(t,{force:true});newInOpenBanner()}}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
