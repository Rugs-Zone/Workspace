/* Bug #53 test: a period Gmail could not list must never be marked done (no skipped mail after an outage).
   Runs the real server syncBox() (or BUNDLE_FILE=...) with a made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
const now = Math.floor(Date.now() / 1e3), DAY = 86400;
function run(state, failsFor) {
  const row = { ...state };
  const sb = { from: () => { const q = { select: () => q, eq: () => q, maybeSingle: () => q, upsert: v => { Object.assign(row, v); return q; }, then: r => r({ data: { ...row } }) }; return q; } };
  const syncWindow = async (box, tok, from, to) => { if (failsFor(from, to)) throw new Error("Gmail 500"); return { saved: 0, scanned: 0, complete: true }; };
  const fn = new Function("sb", "gToken", "syncWindow", "historyDays", "READ", "FIRST_DAYS", "WINDOW", "DEADLINE_MS", cut("async function syncBox(", "function foldAddr(") + "return syncBox;")(
    sb, async () => "t", syncWindow, async () => 30, "r", 7, DAY, 25000);
  return fn("a@x.com", Date.now(), true).then(r => ({ r, row }));
}
let x = await run({ cursor_s: now - 3 * DAY, back_s: now - 40 * DAY }, (from, to) => to < now - DAY);
ok("after an outage, a failed period is not passed over", x.row.cursor_s === now - 3 * DAY || x.row.cursor_s <= now - 3 * DAY + 5, "cursor moved " + Math.round((x.row.cursor_s - (now - 3 * DAY)) / 3600) + " h");
ok("the box is not called up to date", x.row.status === "backfilling" && /retrying/.test(x.row.note), x.row.status + " / " + x.row.note);
x = await run({ cursor_s: x.row.cursor_s, back_s: x.row.back_s }, () => false);
ok("when Gmail works again it catches up", x.row.cursor_s >= now - 700 && x.row.status === "live", x.row.status);
const back = now - 10 * DAY;
x = await run({ cursor_s: now - 100, back_s: back }, (from, to) => to < now - DAY);
ok("old history that failed is not marked loaded", x.row.back_s === back, "history moved " + Math.round((back - x.row.back_s) / DAY) + " days");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
