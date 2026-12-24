// 24 Dec 2026, bug 72: an address was matched as a piece of text, so a longer, similar one counted as mine.
// node server/mailapp-b64.js decode && node server/patch-whole-addr-72.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-2"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__addr72")) { console.log("already done"); process.exit(0); }
const a = "return mine.some(a=>x.includes(a))})}";
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "/* __addr72: whole addresses only */const got=x.match(/[^\\s<>\"',;:()\\[\\]]+@[^\\s<>\"',;:()\\[\\]]+/g)||[];return mine.some(a=>got.includes(a))})}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
