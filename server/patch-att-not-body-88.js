// 24 Dec 2026, bug 88: the body reader took the first text part, even one that was an attached file.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); g = g.replace(/\r\n/g, "\n");
if (g.includes("function isFile88")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (g.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 50)); g = g.replace(a, () => b); };
rep("function partOf(p, mime2) {\n  if (!p) return \"\";", "/* __att88: a named or attached part (and an attached mail) is a file, never this mail's own words */\nfunction isFile88(p) {\n  return !!p.filename || (p.headers || []).some((h) => h.name.toLowerCase() === \"content-disposition\" && /^\\s*attachment/i.test(h.value || \"\"));\n}\nfunction partOf(p, mime2) {\n  if (!p || isFile88(p)) return \"\";");
rep("function bigPart(p, mime2) {\n  if (!p) return null;", "function bigPart(p, mime2) {\n  if (!p || isFile88(p)) return null;");
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-d"); console.log("patched server 2026-12-24-d");
