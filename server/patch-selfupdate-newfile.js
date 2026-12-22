// 22 Dec 2026: a file that is NEW in a release stopped every later self-update (backup of a file that is not there yet threw ENOENT),
// so the office server stayed on 2026-12-18-a without mail-watch.mjs. Run once: node server/patch-selfupdate-newfile.js
const fs = require("fs"), F = "server/local-server/server.mjs";
let s = fs.readFileSync(F, "utf8");
if (s.includes("__updnewfile")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a); s = s.replace(a, () => b); };
rep(`if (!want || want === myVer()) return;`,
    `const lacking = UPD_FILES.filter((f) => !fs.existsSync(path.join(here, f)));   /* 22 Dec 2026 __updnewfile: a file added by the last release is fetched too */
  if (!want || (want === myVer() && !lacking.length)) return;
  if (lacking.length) log("update: missing on this PC:", lacking.join(", "));`);
rep(`for (const f of names) { const p = path.join(here, f); fs.copyFileSync(p, p + ".bak"); }`,
    `for (const f of names) { const p = path.join(here, f); if (fs.existsSync(p)) fs.copyFileSync(p, p + ".bak"); }`);
fs.writeFileSync(F, s); fs.writeFileSync("server/local-server/version.txt", "2026-12-22-a"); console.log("patched, version 2026-12-22-a");
