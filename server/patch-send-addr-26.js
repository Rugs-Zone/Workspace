// 21 Dec 2026 bug #26: Forward (and reply) could go to the wrong person while files were being prepared.
// Cause: To / Cc were left on the shared conversation (t._fwdTo, t._replyTo, t.cc) and only READ after the files had
// been read (an await) - a second forward / reply on the same conversation in that time overwrote them.
// Fix: liveSend takes To, Cc, Bcc and "Replies go to" at the moment Send is clicked (liveSend is called synchronously
// by the click) and keeps them on the mail itself (m._to, m._cc, m._bcc, m._rt), so "Try again" sends to the same
// people too (it used to lose Bcc and Replies-go-to as well).
// Usage: node server/patch-send-addr-26.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__addr26')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("o=NEXT_OPTS||{};NEXT_OPTS=null;m.sending=true;if(isNew)m.wasNew=true;m.imp=!!o.important;",
    "o=NEXT_OPTS||{};NEXT_OPTS=null;m.sending=true;if(isNew)m.wasNew=true;m.imp=!!o.important;\n /* __addr26: the people it goes to are taken NOW (the click), not after the files are read */\n if(m._to==null){m._to=normRcpt(fwd?(t._fwdTo||''):(t._replyTo||replyTo(t)));m._cc=normRcpt(t.cc);m._bcc=normRcpt(o.bcc);m._rt=o.replyTo||''}");
rep("const payload={clientId:m.cid,mailbox:box,threadId:isNew?'':gidOf(t),to:normRcpt(fwd?(t._fwdTo||''):(t._replyTo||replyTo(t))),cc:normRcpt(t.cc),bcc:normRcpt(o.bcc),",
    "const payload={clientId:m.cid,mailbox:box,threadId:isNew?'':gidOf(t),to:m._to,cc:m._cc,bcc:m._bcc,");
rep("receipt:!!o.receipt,replyTo:o.replyTo||'',files,", "receipt:!!o.receipt,replyTo:m._rt,files,");
fs.writeFileSync(f, s); console.log('patched #26');
