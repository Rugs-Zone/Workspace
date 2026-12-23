// 23 Dec 2026, bug 42: a reply to an older mail carried the newest mail's In-Reply-To / References.
// node server/mailapp-b64.js decode && node server/patch-reply-older-42.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", G = "server/local-server/rugs-mail.bundle.mjs", B = "2026-12-23-13"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__irt42")) console.log("app already done"); else {
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("const tr=noTrail?[]:trailOf(t);t.msgs.push({", "const tr=noTrail?[]:trailOf(t);/* __irt42: the mail I chose to answer, if it is not the newest */const _fi=fwd?null:focusMi(t),_irt=_fi!=null&&_fi<t.msgs.length-1&&t.msgs[_fi].mid?t.msgs[_fi].mid:'';t.msgs.push({..._irt?{_irt}:{},");
rep("...(m._sub?{subjectEdited:true}:{}),html:outgoingHTML(m),", "...(m._sub?{subjectEdited:true}:{}),...(m._irt?{replyMid:m._irt}:{}),html:outgoingHTML(m),");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B); }
let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); g = g.replace(/\r\n/g, "\n");
if (!g.includes("__irt42")) { const a = '      refs = ms.map((x) => x.rfc_message_id).filter(Boolean).slice(-10).join(" ");\n    }\n';
  if (g.split(a).length !== 2) throw new Error("server: not found");
  g = g.replace(a, () => '      refs = ms.map((x) => x.rfc_message_id).filter(Boolean).slice(-10).join(" ");\n      /* __irt42: answering an older mail - only an ID that really is in this conversation */\n      const k = p.replyMid ? ms.findIndex((x) => x.rfc_message_id === p.replyMid) : -1;\n      if (k >= 0) { inReplyTo = ms[k].rfc_message_id; refs = ms.slice(0, k + 1).map((x) => x.rfc_message_id).filter(Boolean).slice(-10).join(" "); }\n    }\n');
  fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-i"); console.log("patched server 2026-12-23-i"); }
