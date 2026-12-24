// 24 Dec 2026, bug 110: "Open in Drive" showed the local preview when the file also had a Gmail copy.
// node server/mailapp-b64.js decode && node server/patch-open-drive-110.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-13"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__drv110")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); s = s.replace(a, () => b); };
rep("↗ Open'+(a.link?' in Drive':'')+'</button>'", "↗ Open'+(a.link&&!(emlIs(a.name,a.mime)&&a.gid)?' in Drive':'')+'</button>'");
rep("if(k==='open'&&a.link&&!a.gid){window.open(a.link,'_blank','noopener');return}", "if(k==='open'&&a.link/* __drv110 */){window.open(a.link,'_blank','noopener');return}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
