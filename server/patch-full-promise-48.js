// 23 Dec 2026, bug 48: opening the full editor from Quick reply dropped the promise and its date.
// node server/mailapp-b64.js decode && node server/patch-full-promise-48.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-16"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__prom48")) { console.log("already done"); process.exit(0); }
const a = "if(d.full){const t=T_(d.full),v=$('#qr').value;compose({t,body:v});return}";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "if(d.full){const t=T_(d.full),v=$('#qr').value,pr=$('#qrP')?.value||'',pd=$('#qrD')?.value||'';compose({t,body:v});/* __prom48: the promise and its date come along */const a=$('#layer #cp'),b=$('#layer #cpd');if(a&&pr)a.value=pr;if(b&&pd)b.value=pd;return}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
