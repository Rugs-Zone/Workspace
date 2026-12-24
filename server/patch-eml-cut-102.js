// 24 Dec 2026, bug 102: a part border was recognised anywhere in the text, so the preview cut mails short.
// node server/mailapp-b64.js decode && node server/patch-eml-cut-102.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-9"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__cut102")) { console.log("already done"); process.exit(0); }
const a = "if(b)body.split(new RegExp('\\\\r?\\\\n?--'+reEsc(b)+'(?:--)?[ \\\\t]*\\\\r?\\\\n?')).slice(1)\n";
const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "/* __cut102: a border is a whole line of its own */\n  if(b)body.split(new RegExp('(?:^|\\\\r?\\\\n)--'+reEsc(b)+'(?:--)?[ \\\\t]*(?=\\\\r?\\\\n|$)')).slice(1).map(p=>p.replace(/^\\r?\\n/,''))\n");
if (crlf) s = s.replace(/\n/g, "\r\n");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
