/* test-old-reopen-70.mjs - 24 Dec 2026, bug 70: an old mail recovered later must not reopen work finished after it. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let ok = 0, bad = 0;
const ck = (n, c, x) => { c ? ok++ : bad++; console.log((c ? "PASS  " : "FAIL  ") + n + (c ? "" : "  <- " + JSON.stringify(x))); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(root, "server/local-server/rugs-mail.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const a = src.indexOf("async function rebuildThread(box, tid, newIn) {"), z = src.indexOf("async function syncWindow(", a); if (a < 0 || z < 0) throw new Error("not found");
const BOX = "sales@rugscreation.com", own = e => e.endsWith("@rugscreation.com");
const run = async (sent, done_at) => { let row; const q = data => { const o = { select: () => o, eq: () => o, order: () => o, maybeSingle: () => o, then: f => f({ data }) }; return o; };
  const cur = { status: "done", owner_id: 7, cats: [], done_at };
  const sb = { from: t => ({ select: () => q(t === "rm_messages" ? [{ from_email: "b@buyer.com", to_text: BOX, cc_text: "", direction: "in", sent_at: sent, labels: [], subject: "s" }] : cur), upsert: r => { row = r; return { then: f => f({ data: null }) }; } }) };
  await new Function("sb", "must", "isOwn", "addrs", "AUTO_RE", "log", src.slice(a, z) + "return rebuildThread;")(sb, r => r, own, s => String(s || "").match(/[^\s,<>]+@[^\s,<>]+/g) || [], /noreply/, async () => {})(BOX, "t1", true); return row.status; };
let r = await run("2026-12-01T10:00:00Z", "2026-12-20T10:00:00Z"); ck("an old recovered mail leaves finished work finished", r === undefined, r);
r = await run("2026-12-21T10:00:00Z", "2026-12-20T10:00:00Z"); ck("a mail after Done reopens it", r === "open", r);
r = await run("2026-12-20T09:55:00Z", "2026-12-20T10:00:00Z"); ck("so does one that crossed with the Done click", r === "open", r);
r = await run("2026-12-01T10:00:00Z", null); ck("with no Done time it reopens as before", r === "open", r);
console.log(ok + " PASS, " + bad + " FAIL"); process.exit(bad ? 1 : 0);
