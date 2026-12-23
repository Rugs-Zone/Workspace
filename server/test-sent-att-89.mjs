/* test-sent-att-89.mjs - 24 Dec 2026, bug 89: when a sent mail cannot be read back from Gmail, the saved copy
   must still say which files went with it. Runs the server's own fallback code. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const ck = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(x))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(root, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("    row = { gmail_thread_id: sent.threadId };"), z = src.indexOf("\n  }\n", a); if (a < 0 || z < 0) throw new Error("fallback not found");
const run = async files => { let saved; await new Function("sb", "sent", "box", "fromName", "to", "cc", "subject", "p", "u", "files", "return (async()=>{let row;\n" + src.slice(a, z) + "\n})()")(
  { from: () => ({ upsert: async r => { saved = r; return {}; } }) }, { id: "g1", threadId: "t1" }, "m@x", "N", "b@y", "", "S", { text: "hi" }, { id: 1 }, files); return saved; };
let r = await run([{ name: "price.xlsx", type: "application/x-xls", b64: Buffer.alloc(1000).toString("base64") }, { name: "a.txt", type: "", b64: "aGk=" }]);
ck("the saved copy says it has files", r.has_attachments === true, r.has_attachments);
ck("with their names and types", r.attachments?.map(x => x.name + " " + x.mime).join() === "price.xlsx application/x-xls,a.txt application/octet-stream", r.attachments);
ck("and their exact sizes (the download matches by size)", r.attachments?.map(x => x.size).join() === "1000,2", r.attachments);
r = await run([]); ck("a mail without files is unchanged", r.has_attachments === false && r.attachments.length === 0, r.attachments);
console.log(ok + " PASS, " + bad + " FAIL"); process.exit(bad ? 1 : 0);
