// 23 Dec 2026, bug 40: the delayed "make this window internal" steps changed whatever window was open by then.
// node server/mailapp-b64.js decode && node server/patch-im-convert-40.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-12"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__im40")) { console.log("already done"); process.exit(0); }
const a = "var go=function(){var L=document.querySelector('#layer'),dl=L&&L.querySelector('.dlg');if(!dl||!L.querySelector('#cb'))return;";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "var go=function(){var L=document.querySelector('#layer'),dl=L&&L.querySelector('.dlg');if(!dl||dl!==d0/* __im40: only the window opened for this */||!L.querySelector('#cb'))return;");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
