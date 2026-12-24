// 24 Dec 2026, bug 103: a "%" in one picture's name made the whole attached mail "empty or damaged".
// node server/mailapp-b64.js decode && node server/patch-odd-pic-103.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-7"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__pic103")) { console.log("already done"); process.exit(0); }
const a = "const want=decodeURIComponent(id).toLowerCase();";
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "let want=id;try{want=decodeURIComponent(id)}catch(e){/* __pic103: not an encoded name - use it as written */}want=want.toLowerCase();");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
