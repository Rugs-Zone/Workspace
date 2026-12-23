// 23 Dec 2026, bug 16: the mail-text branch of the search ignored from:, to: and subject:, so it returned mails from the
// wrong sender or subject. node server/patch-search-filters-16.js
const fs = require("fs"), G = "server/local-server/rugs-mail-list.bundle.mjs"; let s = fs.readFileSync(G, "utf8");
if (s.includes("__find16")) { console.log("already done"); process.exit(0); }
const a = 'if (f.att) c3.push("m3.has_attachments");';
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => '/* __find16: the same from:/to:/subject: filters as the other branches */\n      if (f.from) c3.push("(coalesce(m3.from_name,\'\') || \' \' || coalesce(m3.from_email,\'\')) ilike " + P(like(f.from)));\n      if (f.to) c3.push("(coalesce(m3.to_text,\'\') || \' \' || coalesce(m3.cc_text,\'\')) ilike " + P(like(f.to)));\n      if (f.subject) c3.push("coalesce(m3.subject,\'\') ilike " + P(like(f.subject)));\n      ' + a);
fs.writeFileSync(G, s); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-f"); console.log("patched server 2026-12-23-f");
