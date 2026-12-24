// 24 Dec 2026, bug 70: any "new to us" mail reopened a finished conversation, even one older than the Done click.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); g = g.replace(/\r\n/g, "\n");
if (g.includes("__old70")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (g.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); g = g.replace(a, () => b); };
rep('.select("status,owner_id,cats").eq("mailbox", box).eq("gmail_thread_id", tid).maybeSingle(), "reading a conversation");', '.select("status,owner_id,cats,done_at").eq("mailbox", box).eq("gmail_thread_id", tid).maybeSingle(), "reading a conversation");');
rep('cur.status === "done" && newIn && inb(last)) {', 'cur.status === "done" && newIn && inb(last) && /* __old70: 10 minutes for a mail that crossed with the click */ !(Date.parse(last.sent_at) < Date.parse(cur.done_at) - 6e5)) {');
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-f"); console.log("patched server 2026-12-24-f");
