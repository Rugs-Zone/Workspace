// 24 Dec 2026, bug 77: the regular check never moved "last checked" or removed the slow warning.
// node server/mailapp-b64.js decode && node server/patch-last-check-77.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-8"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__last77")) { console.log("already done"); process.exit(0); }
const a = "const{newMail,changed}=await loadList(!lastList);if(!changed)return true;";
if (s.split(a).length !== 2) throw new Error("not found exactly once");
s = s.replace(a, () => "const{newMail,changed}=await loadList(!lastList);/* __last77 */S.lastSync=Date.now();if(window.rzSlowBar)rzSlowBar(null);if(!changed)return true;");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
