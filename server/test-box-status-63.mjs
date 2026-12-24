/* test-box-status-63.mjs - bug 63: a mailbox whose mail cannot be listed must not show as Live. Made-up data only. */
import fs from "node:fs"; import { boot, ck, done } from "./app-harness.mjs";
const src = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url), "utf8").replace(/\r/g, "");
const code = src.slice(src.indexOf("async function syncBox("), src.indexOf("function foldAddr("));
async function run(broken) {
  const rows = [], old = new Date(Date.now() - 3600e3).toISOString();
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { mailbox: "a@x.com", cursor_s: Math.floor(Date.now() / 1e3) - 900, back_s: 1, last_sync: old } }), upsert: async r => { rows.push(r); return {}; } };
  const fn = new Function("sb", "gToken", "READ", "FIRST_DAYS", "WINDOW", "DEADLINE_MS", "historyDays", "syncWindow", code + "return syncBox;")(
    { from: () => q }, async () => "t", "r", 30, 86400, 25000, async () => 1, async () => { if (broken) throw new Error("Gmail 500"); return { saved: 0, scanned: 0, complete: true }; });
  await fn("a@x.com", Date.now()); return rows[rows.length - 1];
}
let r = await run(true);
ck("a mailbox Gmail cannot list is not saved as live, and the note says why", r.status !== "live" && /could not list the latest mail/.test(r.note), r);
ck("its last real success is not overwritten", !("last_sync" in r), r.last_sync);
r = await run(false); ck("a good check is Live with a new time", r.status === "live" && !!r.last_sync, r);
const manual = src.slice(src.indexOf('case "sync": {'), src.indexOf('case "sync": {') + 900);
ck("a failed manual check is saved as error too", /status: "error"/.test(manual));
const { browser, page, errs } = await boot(process.argv[2]);
const h = await page.evaluate(() => { const old = new Date(Date.now() - 3600e3).toISOString(), now = new Date().toISOString();
  S.boxes = [{ mailbox: "bad@x.com", status: "backfilling", last_sync: old, note: "scanned 0, saved 0, Gmail could not list the latest mail (1x) - retrying" }, { mailbox: "stale@x.com", status: "live", last_sync: old }, { mailbox: "ok@x.com", status: "live", last_sync: now }];
  const d = document.createElement("div"); d.innerHTML = boxStatusHTML(); return [...d.querySelectorAll(".prow")].map(p => p.textContent); });
ck("a failing mailbox says Problem and names its last good check", /Problem/.test(h[0]) && /last good/.test(h[0]), h[0]);
ck("a mailbox not checked for an hour does not say Live", !/Live/.test(h[1]) && /Not checked/.test(h[1]), h[1]);
ck("a fresh one says Live", /Live/.test(h[2]), h[2]);
ck("no page errors", !errs.length, errs); await browser.close(); done();
