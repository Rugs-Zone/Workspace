// 23 Dec 2026, bug 43: ANY picture was taken out of a mail that included light-living.com - for every recipient.
// Their limit is 100 MIME parts, so pictures now go only when pictures + files would really pass it.
// node server/mailapp-b64.js decode && node server/patch-lj-pictures-43.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-18"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__lj43")) { console.log("already done"); process.exit(0); }
const a = "var h=String(p.html||''),n0=h.length;\n h=h.replace(/<img";
const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "var h=String(p.html||''),n0=h.length;\n /* __lj43: one part per inline picture and per file, plus a few for the text - take out only above 90 */\n if((h.match(/<img\\b[^>]*\\bsrc\\s*=\\s*[\"']?(?:cid:|data:)/gi)||[]).length+((p.files||[]).length)<=90)return p.html;\n h=h.replace(/<img");
if (crlf) s = s.replace(/\n/g, "\r\n");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
