/* test-im-long-41.mjs - 23 Dec 2026, bug 41: a long internal mail must never be cut without saying. Real server code,
   stand-in database. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ck = (n, c, w) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + w)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail-list.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const i = src.indexOf('if (p.action === "imSend" || p.action === "imList"'); let d = 0, j = src.indexOf("{", i);
for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && !--d) break; }
const run = new Function("p", "u", "pool", "out", "globalThis", "return (async()=>{" + src.slice(i, j + 1) + "})()");
async function send(body) { let saved = null, res; const pool = { query: async (sql, v) => { if (/^insert into public\.rm_internal \(/.test(sql)) saved = v; return { rows: [{ id: 1 }] }; } };
  await run({ action: "imSend", to: ["b"], subject: "s", body }, { id: "a" }, pool, (x, s) => (res = { x, s: s || 200 }), { __rzIm: true });
  return { saved: saved && saved.find(v => typeof v === "string" && v.startsWith("x")), res }; }
let r = await send("x".repeat(60000));
ck("a 60,000 character mail is saved in full", r.saved && r.saved.length === 60000, r.saved ? r.saved.length : JSON.stringify(r.res));
r = await send("x".repeat(300000));
ck("a mail that is far too long is refused, not cut", !r.saved && r.res.s === 400 && /too long/i.test(r.res.x.error), JSON.stringify([r.saved && r.saved.length, r.res]).slice(0, 200));
r = await send("x short"); ck("a short mail is sent as before", r.saved === "x short", JSON.stringify(r.res));
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
