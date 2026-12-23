// 24 Dec 2026, bug 89: the saved copy of a sent mail (used when Gmail cannot be read back) had no file details.
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let g = fs.readFileSync(G, "utf8");
if (g.includes("__att89")) { console.log("already done"); process.exit(0); }
const a = 'body_html: "", sent_at: (/* @__PURE__ */ new Date()).toISOString(), sent_by: u.id }, { onConflict: "mailbox,gmail_id" });';
if (g.split(a).length !== 2) throw new Error("not found exactly once");
g = g.replace(a, () => 'body_html: "", /* __att89 */ has_attachments: files.length > 0, attachments: files.map((f) => ({ name: f.name, mime: f.type || "application/octet-stream", size: Buffer.from(f.b64, "base64").length })), sent_at: (/* @__PURE__ */ new Date()).toISOString(), sent_by: u.id }, { onConflict: "mailbox,gmail_id" });');
fs.writeFileSync(G, g); fs.writeFileSync("server/local-server/version.txt", "2026-12-24-b"); console.log("patched server 2026-12-24-b");
