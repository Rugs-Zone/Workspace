// 23 Dec 2026, bug 44: the quick reply box kept its text after sending (the redraw put it back).
// node server/mailapp-b64.js decode && node server/patch-quick-clear-44.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-14"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__qclr44")) { console.log("already done"); process.exit(0); }
const a = "sendReply(t,txt,p,dv,false,false,'',true,{to:d.qto,cc:''});return}   /* __qr27";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "/* __qclr44: emptied first, so the redraw has nothing to put back */['#qr','#qrP','#qrD'].forEach(i=>{const x=$(i);if(x)x.value=''});" + a);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
