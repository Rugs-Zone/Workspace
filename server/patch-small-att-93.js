// 24 Dec 2026, bug 93: a file with its contents inside the message (no attachment ID) was never listed.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); g = g.replace(/\r\n/g, "\n");
if (g.includes("__small93")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (g.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); g = g.replace(a, () => b); };
rep("  /* 24 Nov 2026: a mail attached as a file that Gmail expanded instead of keeping whole - no", "  /* __small93: a small file can sit inside the message itself - `part` keeps its bytes out of the database */\n  else if (p.filename && p.body?.data) out.push({ id: \"\", name: p.filename, mime: p.mimeType, size: p.body.size || 0, ...inline ? { inline: true } : {}, ...cid ? { cid } : {}, part: p });\n  /* 24 Nov 2026: a mail attached as a file that Gmail expanded instead of keeping whole - no");
rep('      let data = a2.data || "";\n', '      let data = a2.data || a2.part?.body?.data || "";\n');
rep("attachments(m.payload).find((x) => (x.size || 0) < 8 * 1048576);", "attachments(m.payload).find((x) => (x.id || x.data) && (x.size || 0) < 8 * 1048576);");
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-g"); console.log("patched server 2026-12-24-g");
