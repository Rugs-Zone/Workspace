// 23 Dec 2026, bug 20: a downloaded attachment counted as 0 bytes (its bytes are in .u8, the code looked at .b64/.data),
// so the memory saver never let any go. node server/mailapp-b64.js decode && node this && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-11"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__attsz20")) { console.log("already done"); process.exit(0); }
const a = "try{ATT_SZ[k]=((r&&(r.b64||r.data))||'').length||0}catch(e){logErr(e)}";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "try{ATT_SZ[k]=(r&&r.u8&&r.u8.length)||0/* __attsz20 */}catch(e){logErr(e)}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
