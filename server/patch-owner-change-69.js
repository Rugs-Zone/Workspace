// 24 Dec 2026, bug 69: the "did anything change" value used only the owner's length and first letter.
// node server/mailapp-b64.js decode && node server/patch-owner-change-69.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-5"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__own69")) { console.log("already done"); process.exit(0); }
const a = "h=(h*31+(t.owner?t.owner.length*7+t.owner.charCodeAt(0):0))|0;";
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "/* __own69: the whole owner ID */{const o=String(t.owner||'');h=(h*31+o.length)|0;for(let j=0;j<o.length;j++)h=(h*31+o.charCodeAt(j))|0}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
