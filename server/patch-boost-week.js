/* patch-boost-week.js - 14 Dec 2026 (Priyanshu: "boost Rugs Email for 1 week, everyone on boost mode, nothing lags").
 * From now until 21 Dec 2026 10:30 IST every PC runs in Lite (Boost) mode, whatever it chose before.
 * Mail checks stay at the normal 15 s during the week (Lite alone slows them to 60 s) so new mail is never later.
 * After the week each PC goes back to its own setting. Usage: node server/patch-boost-week.js [file]. Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__boostweek")) { console.log("patch-boost-week: already applied"); process.exit(0); }
const rep = (a, b) => { if (h.split(a).length !== 2) throw new Error("not found once: " + a.slice(0, 60)); h = h.replace(a, () => b); };
rep("window.LITE=lo==='1'?true:lo==='0'?false:(dm<=4&&hc<=4);",
  "window.LITE=lo==='1'?true:lo==='0'?false:(dm<=4&&hc<=4);\n /* __boostweek 14 Dec 2026: every PC in Boost (Lite) mode until 21 Dec 2026 10:30 IST */ window.BOOSTWK=Date.now()<Date.UTC(2026,11,21,5,0);if(window.BOOSTWK)window.LITE=true;");
{ const a = "setInterval(poll,window.LITE?60000:"; const n = h.split(a).length - 1; if (n < 1) throw new Error("poll timer not found"); h = h.split(a).join("setInterval(poll,window.LITE&&!window.BOOSTWK?60000:"); }
fs.writeFileSync(F, h); console.log("patch-boost-week: on for every PC until 21 Dec 10:30 IST");
