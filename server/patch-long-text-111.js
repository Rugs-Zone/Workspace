// 24 Dec 2026, bug 111: text previews stopped at a limit without saying so.
// node server/mailapp-b64.js decode && node server/patch-long-text-111.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", V = "mail-v2.js", B = "2026-12-24-14"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__long111")) { console.log("already done"); process.exit(0); }
const rep = (t, a, b) => { if (t.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 60)); return t.replace(a, () => b); };
const NOTE = "Only the first part is shown here. Press Download for the whole file.";
s = rep(s, "esc(new TextDecoder().decode(u8).slice(0,200000))}</pre>`;", "esc(new TextDecoder().decode(u8).slice(0,200000))}</pre>`+/* __long111 */(new TextDecoder().decode(u8).length>200000?'<p class=\"lead\" role=\"note\">" + NOTE + "</p>':'');");
s = rep(s, "file.slice(0,200000).text().then(s=>{tx.textContent=s});", "file.slice(0,200000).text().then(s=>{tx.textContent=(file.size>200000?'" + NOTE + "\\n\\n':'')+s});");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
let v = fs.readFileSync(V, "utf8");
v = rep(v, "txt(new TextDecoder().decode(b.u8).slice(0, 300000)) + '</pre>';", "txt(new TextDecoder().decode(b.u8).slice(0, 300000)) + '</pre>' + (new TextDecoder().decode(b.u8).length > 300000 ? '<p role=\"note\">" + NOTE + "</p>' : '');");
fs.writeFileSync(F, s); fs.writeFileSync(V, v); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
