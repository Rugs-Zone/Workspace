// 23 Dec 2026, bug 45: my default signature was selected in the box but the mail kept the other one.
// node server/mailapp-b64.js decode && node server/patch-default-sig-45.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-15"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__sig45")) { console.log("already done"); process.exit(0); }
const a = "if(dflt!=null&&[...sel.options].some(op=>op.value===dflt)){sel.value=dflt}";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "if(dflt!=null&&!o.html&&!o.did&&o.draft==null&&[...sel.options].some(op=>op.value===dflt)){sel.value=dflt;sel.dispatchEvent(new Event('change'))/* __sig45: put it IN the mail, not only in the box; a reopened draft keeps its own */}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
