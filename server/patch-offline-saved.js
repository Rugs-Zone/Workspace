// 24 Dec 2026: Work offline in the desktop app (1.8.9+) asks the app for its saved copy instead of refusing.
// node server/mailapp-b64.js decode && node server/patch-offline-saved.js && node server/mailapp-b64.js encode
const fs = require("fs"), APP = "2026-12-24-20", F = ".tmp/email.html";
let s = fs.readFileSync(F, "utf8");
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 70)); s = s.replace(a, () => b); };
if (s.includes("__offsaved")) { console.log("already done"); process.exit(0); }
rep("&&document.body.classList.contains('rz-offline'))throw new Error('Working offline - open Send / Receive and press Go online');",
  "&&document.body.classList.contains('rz-offline')){/* __offsaved */if(window.rzDesktop&&window.rzDesktop.version>=2&&!/^(find|sync)$/.test(action))p={...p,savedOnly:1};else throw new Error('Working offline - open Send / Receive and press Go online')}");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + APP + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", APP); console.log("patched", APP);
