// 24 Dec 2026, bug 91: an empty Gmail answer was handed on as an empty file.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8"); const nl = g.includes("\r\n") ? "\r\n" : "\n";
if (g.includes("__empty91")) { console.log("already done"); process.exit(0); }
const a = "      const outA = { name: a2.name, mime: a2.mime, b64: toStdB64(data) };";
if (g.split(a).length !== 2) throw new Error("not found exactly once");
g = g.replace(a, () => a + nl + '      /* __empty91: Gmail\'s size is the exact byte count - less than that is a failed download */' + nl + '      if (a2.size && !outA.b64) throw new E("Gmail did not send the whole file - please try again");');
fs.writeFileSync(G, g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-c"); console.log("patched server 2026-12-24-c");
