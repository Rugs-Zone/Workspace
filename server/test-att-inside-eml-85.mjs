/* Bug #85: a PDF inside an attached mail must not come out empty (BUNDLE_FILE=... tests another copy). */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { }
const toStdB64 = (s) => String(s).replace(/-/g, "+").replace(/_/g, "/");
const rfc822Raw = new Function("toStdB64", "E", cut("function rfc822Raw(part) {", "\n}\n") + "\n}\nreturn rfc822Raw;")(toStdB64, E);
const PDF = Buffer.from("%PDF-1.4 made up file").toString("base64");
const ask = async (fetched) => {
  const part = { parts: [{ headers: [{ name: "Content-Type", value: 'multipart/mixed; boundary="b"' }], parts: [
    { headers: [{ name: "Content-Type", value: "text/plain" }], body: { data: "aGk=", size: 2 } },
    { headers: [{ name: "Content-Type", value: "application/pdf" }], body: { attachmentId: "pdf1", size: Buffer.from(PDF, "base64").length } }] }] };
  const fn = new Function("u", "p", "E", "needBox", "attKey", "attGet", "attPut", "gToken", "gmail", "READ", "sb", "rescueMsg", "attachments", "inlineParts", "toStdB64", "rfc822Raw",
    "return (async () => { switch ('attachment') { " + cut('case "attachment": {', 'case "search": {') + " } })();");
  try { const r = await fn({}, { gmailId: "m1", mailbox: "a@x.com", name: "Mail.eml" }, E, async () => {}, () => "k", async () => null, async () => {}, async () => "t",
    async (t, q) => q.includes("/attachments/") ? { data: fetched } : { payload: {} }, "r", null, null, () => [{ id: "", name: "Mail.eml", size: 0, rebuild: true, part }], () => [], toStdB64, rfc822Raw);
    return Buffer.from(r.b64, "base64").toString(); }
  catch (e) { return "error: " + e.message; } };
let r = await ask(PDF);
ok("the PDF inside the attached mail has its content", r.includes(PDF), r.slice(-120));
r = await ask("");
ok("Gmail sends nothing for it: an error, not an empty file", /^error: .*whole file/.test(r), r.slice(0, 80));
r = await ask(PDF.slice(0, 8));
ok("Gmail sends only part of it: an error too", /^error: .*whole file/.test(r), r.slice(0, 80));
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
