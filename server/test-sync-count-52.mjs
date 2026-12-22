/* Bug #52 test: a mail that failed to download must not be counted as received.
   Runs the real server syncWindow() (or BUNDLE_FILE=...) with a made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
function world(broken) {
  const stored = new Set();
  const sb = { from: () => { const q = { select: () => q, eq: () => q, in: () => q, then: r => r({ data: [...stored].map(gmail_id => ({ gmail_id })) }) }; return q; } };
  const gmail = async (t, p) => { if (p.startsWith("messages?")) return { messages: ["m1", "m2", "m3"].map(id => ({ id })) };
    const id = p.slice(9).split("?")[0]; if (broken[id]) throw Object.assign(new Error("Gmail " + broken[id]), { code: broken[id] }); return { id, threadId: "t" + id }; };
  const fn = new Function("sb", "gmail", "saveMessage", "rebuildThread", "isOwn", "DEADLINE_MS", cut("async function syncWindow(", "async function historyDays(") + "return syncWindow;")(
    sb, gmail, async (b, m) => { stored.add(m.id); return { direction: "in" }; }, async () => {}, () => false, 25000);
  return { stored, run: () => fn("a@x.com", "t", 1, 2, 25, Date.now()) };
}
let broken = { m2: 500 }, w = world(broken), r = await w.run();
ok("a failed download is not counted", r.saved === 2, "saved " + r.saved);
ok("the period is not marked finished", r.complete === false, JSON.stringify(r));
delete broken.m2; r = await w.run();
ok("next run fetches it", w.stored.has("m2") && r.saved === 1 && r.complete === true, JSON.stringify(r));
w = world({ m2: 404 }); r = await w.run();
ok("a mail Gmail no longer has does not hold anything up", r.complete === true && r.saved === 2, JSON.stringify(r));
w = world({ m2: 500 }); const seen = []; for (let i = 0; i < 5; i++) seen.push((await w.run()).complete);
ok("after 5 tries it moves on (never for ever)", seen.join() === "false,false,false,false,true", seen.join());
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
