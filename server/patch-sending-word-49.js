// 23 Dec 2026, bug 49: "Sent" was shown at the click, before the server had answered. Now it says "Sending…"; the
// existing "sent" confirmation appears once delivery is confirmed. node server/mailapp-b64.js decode && node this && encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-23-17"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__word49")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
rep("toast(p?'Sent · reminder set 🤝':'Sent ✓');render()}", "toast('Sending…'/* __word49 */);render()}");
rep("if(!nt.msgs[0].schedAt)toast('Sent ✓ — it is in Sent');", "if(!nt.msgs[0].schedAt)toast('Sending…');");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
