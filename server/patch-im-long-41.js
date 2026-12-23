// 23 Dec 2026, bug 41: the server cut an internal mail at 20,000 characters and said "Sent". Now up to 200,000 is kept
// whole, and anything longer is refused. node server/patch-im-long-41.js
const fs = require("fs"), G = "server/local-server/rugs-mail-list.bundle.mjs"; let s = fs.readFileSync(G, "utf8");
if (s.includes("__im41")) { console.log("already done"); process.exit(0); }
const a = 'const body = String(p.body || "").trim().slice(0, 20000);';
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => 'const body = String(p.body || "").trim();\n        if (body.length > 200000) return out({ error: "This mail is too long (over 200,000 characters) - send part of it as a file" }, 400); /* __im41: never cut */');
fs.writeFileSync(G, s); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-h"); console.log("patched server 2026-12-23-h");
