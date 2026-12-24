// 24 Dec 2026, bug 71: in a buyer conversation, a colleague's mail to us counted as our reply to the buyer.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); g = g.replace(/\r\n/g, "\n");
if (g.includes("__reply71")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (g.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); g = g.replace(a, () => b); };
rep("  const firstReply = firstIn ? ms.find((x) => !ext(x) && x.sent_at > firstIn.sent_at) : null;",
  "  /* __reply71: with a buyer in the conversation, a colleague's mail is a reply only if it went to someone outside */\n  const reply = (x) => !ext(x) && !(firstIn && colleague(x) && !addrs(x.to_text + \" \" + (x.cc_text || \"\")).some((e) => !isOwn(e.toLowerCase())));\n  const firstReply = firstIn ? ms.find((x) => reply(x) && x.sent_at > firstIn.sent_at) : null;");
rep("    has_out: ms.some((x) => !ext(x)),", "    has_out: ms.some(reply),");
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-e"); console.log("patched server 2026-12-24-e");
