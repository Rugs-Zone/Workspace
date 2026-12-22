// 22 Dec 2026 bug #27: a quick reply went to the To / Cc an earlier full reply or forward had left on the conversation.
// Each reply now carries its own addresses (last argument of sendReply -> m._to / m._cc); nothing is kept on the conversation.
// Quick reply sends only to the address written above its box (data-qto), without Cc; without an address it does not send.
// node server/mailapp-b64.js decode && node server/patch-quick-reply-27.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-22-2"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__qr27")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("<div class=\"to\">Quick reply to ${esc(t.email)}</div>", "<div class=\"to\">${normRcpt(replyTo(t))?'Quick reply to '+esc(normRcpt(replyTo(t))):'No address found to reply to - use the full editor'}</div>");
rep("data-qsend=\"${t.id}\">Send</button>", "data-qsend=\"${t.id}\" data-qto=\"${esc(normRcpt(replyTo(t)))}\">Send</button>");
rep("  sendReply(t,txt,p,dv);return}", "  if(!d.qto){toast('No address found to reply to - open the full editor and type it');return}\n  sendReply(t,txt,p,dv,false,false,'',true,{to:d.qto,cc:''});return}   /* __qr27: only the address on the screen */");
rep("function sendReply(t,txt,p,dv,fwd,noTrail,html,withSig=true){", "function sendReply(t,txt,p,dv,fwd,noTrail,html,withSig=true,adr=null){");
rep("trail:tr,fwd:!!fwd});t.last=Date.now();", "trail:tr,fwd:!!fwd,...(adr?{_to:normRcpt(adr.to),_cc:normRcpt(adr.cc)}:{})});t.last=Date.now();");
rep("if(t){t.cc=ccV;if(o.fwd)t._fwdTo=toV;else t._replyTo=toV;sendReply(t,bodyV||'(picture)',p,dv,o.fwd,true,htmlV,withSig)}", "if(t){sendReply(t,bodyV||'(picture)',p,dv,o.fwd,true,htmlV,withSig,{to:toV,cc:ccV})}");
rep("if(m._to==null){m._to=normRcpt(fwd?(t._fwdTo||''):(t._replyTo||replyTo(t)));m._cc=normRcpt(t.cc);m._bcc=normRcpt(o.bcc);m._rt=o.replyTo||''}",
    "if(m._to==null){m._to=fwd?'':normRcpt(replyTo(t));m._cc=isNew?normRcpt(t.cc):''}\n if(m._bcc==null){m._bcc=normRcpt(o.bcc);m._rt=o.replyTo||''}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'"); fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
