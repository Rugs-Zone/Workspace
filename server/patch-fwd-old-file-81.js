// 22 Dec 2026 bug #81: forwarding a mail without files could attach an older mail's file.
// Cause: the Forward window ticked the files of the newest mail THAT HAS files, not of the mail being forwarded.
// Fix: tick only the files of the latest mail of the conversation (a reply that was never sent, "Not sent" or still
// sending, does not count). Older files stay in the list, unticked.
// Usage: node server/patch-fwd-old-file-81.js .tmp/email.html   (safe to run twice)
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
if (s.includes('__old81')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); } s = s.replace(a, () => b); }
rep("const OA=origAtts(t),newest=Math.max.apply(null,OA.map(a=>a.mi));let run=0;",
    "const OA=origAtts(t),newest/* __old81: the mail being forwarded */=(t.msgs||[]).reduce((n,m,i)=>m&&!m.failed&&!m.sending?i:n,-1);let run=0;");
rep("The newest mail's files are ticked for you.", "Only the files of the mail you are forwarding (the latest one) are ticked for you.");
fs.writeFileSync(f, s); console.log('patched #81');
