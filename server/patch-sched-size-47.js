// 23 Dec 2026, bug 47: 15 MB of files could be sent now but not later (the saved copy was limited to 20 MB, and the
// files alone are 20 MB once encoded). node server/patch-sched-size-47.js
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let s = fs.readFileSync(G, "utf8");
if (s.includes("__size47")) { console.log("already done"); process.exit(0); }
const a = "JSON.stringify(p.payload).length > 20 * 1024 * 1024)";
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => "JSON.stringify(p.payload).length > 30 * 1024 * 1024/* __size47: 16 MB of files is 22 MB encoded, plus the text */)");
fs.writeFileSync(G, s); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-k"); console.log("patched server 2026-12-23-k");
