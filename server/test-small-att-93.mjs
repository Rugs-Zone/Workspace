/* test-small-att-93.mjs - 24 Dec 2026, bug 93: a small file that Gmail puts straight inside the mail must be listed and open. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const ck = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(x))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(root, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, z) => { const i = src.indexOf(a), j = src.indexOf(z, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
const attachments = new Function(cut("function attachments(p, out = []) {", "\n}\n") + "\n}\nreturn attachments;")();
const small = { mimeType: "text/csv", filename: "po.csv", headers: [], body: { size: 3, data: "YSxi" } }, big = { mimeType: "application/pdf", filename: "a.pdf", headers: [], body: { size: 9000, attachmentId: "A1" } };
const list = attachments({ mimeType: "multipart/mixed", parts: [{ mimeType: "text/plain", filename: "", headers: [], body: { data: "aGk" } }, small, big] });
ck("the small file is listed with the big one", list.map(x => x.name).join() === "po.csv,a.pdf", list.map(x => x.name));
ck("the message text is not listed as a file", list.length === 2, list.length);
const stored = list.map(({ part, ...x }) => x); ck("its contents are not stored in the database", !JSON.stringify(stored).includes("YSxi"), stored);
const a = src.indexOf("      let data = a2.data || "), z = src.indexOf("      return outA;\n", a);
const get = a2 => new Function("a2", "mid", "gTry", "toStdB64", "attPut", "ack", "E", "return (async()=>{\n" + src.slice(a, z) + "return outA;})()")(a2, "g", async () => ({ data: "QUJD" }), s => s, async () => {}, "k", Error).then(x => x.b64, e => e.message);
ck("it downloads from the mail itself", list[0] && await get(list[0]) === "YSxi", list[0] && await get(list[0]));
ck("a normal file downloads as before", await get(list.find(x => x.name === "a.pdf")) === "QUJD", "");
ck("the preview job never asks Gmail for a file without an ID", /attachments\(m\.payload\)\.find\(\(x\) => \(x\.id \|\| x\.data\) && /.test(src), "line");
console.log(ok + " PASS, " + bad + " FAIL"); process.exit(bad ? 1 : 0);
