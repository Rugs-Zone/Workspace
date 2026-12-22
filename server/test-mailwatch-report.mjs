/* test-mailwatch-report.mjs - 22 Dec 2026: the missing-mail report and alert in mail-watch.mjs, with a fake database and a fake mail sender.
   No real mail is sent. Run: node server/test-mailwatch-report.mjs */
import fs from "node:fs";
process.env.SUPABASE_URL = "http://fake"; process.env.SUPABASE_SERVICE_ROLE_KEY = "x";
const trace = [], alerts = []; let gap = null, sendFails = false;
globalThis.fetch = async (u, o) => { trace.push(...JSON.parse(o.body)); return new Response("", { status: 201 }); };
const MSG = { g1: { from_email: "a@buyer.com", subject: "PO <1>", direction: "in" }, g2: { from_email: "b@buyer.com", subject: "PO 2", direction: "in" }, g3: { from_email: "me@rugscreation.com", subject: "Re", direction: "out" } };
const pool = { query: async (q, a) => {
  if (/cron_key/.test(q)) return { rows: [{ v: "K" }] };
  if (/gap_check/.test(q)) return { rows: gap ? [{ value: gap }] : [] };
  if (/unnest/.test(q)) return { rows: a[1].map((id, i) => ({ id, mailbox: a[0][i], ...MSG[id] })).filter((x) => x.direction === "in").map((x) => ({ ...x, sent_at: "2026-12-22T05:00:00Z", saved_at: null })) };
  throw new Error("unexpected query " + q.slice(0, 60)); } };
const handler = async (r) => { const b = await r.json(); if (sendFails) return new Response("no", { status: 500 }); alerts.push(b); return new Response('{"alert":"sent"}'); };
const w = await import("./local-server/mail-watch.mjs"); w.setup({ pool, handler, log() {} });
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const T = Date.parse("2026-12-22T06:00:00Z"), M = 60000, round = (n, boxes) => { gap = { at: new Date(T + n * M).toISOString(), boxes }; };
await w.reportGap(T); ck("no result yet: nothing happens", !alerts.length && !trace.length);
round(0, { "x@r.com": { fixed_ids: [] } }); await w.reportGap(T); ck("nothing was missing: no alert", !alerts.length && !trace.length);
round(5, { "x@r.com": { fixed_ids: ["g1", "g3"] } }); await w.reportGap(T + 5 * M);
ck("a fetched mail sends one alert", alerts.length === 1 && /^Rugs Email: 1 mail/.test(alerts[0].alert.subject)); ck("the subject is escaped, our own mail is not listed", /PO &lt;1&gt;/.test(alerts[0].alert.html) && !/me@rugs/.test(alerts[0].alert.html));
ck("it is written to the trace log", trace.filter((e) => e.kind === "gmail_gap").length === 1);
await w.reportGap(T + 6 * M); ck("the same result is reported once", alerts.length === 1 && trace.length === 1);
round(10, { "x@r.com": { fixed_ids: ["g2"] } }); await w.reportGap(T + 10 * M); ck("within 30 min: logged, alert waits", alerts.length === 1 && trace.length === 2);
round(15, { "x@r.com": { fixed_ids: ["g2"], skipped: "out of time this round" } }); await w.reportGap(T + 15 * M); ck("a skipped mailbox is not reported again", trace.length === 2);
sendFails = true; await w.reportGap(T + 36 * M); sendFails = false; ck("alert mail failed: kept", alerts.length === 1);
await w.reportGap(T + 37 * M); ck("... and not retried every minute", alerts.length === 1);
await w.reportGap(T + 67 * M); ck("... sent on the next try with the waiting mail", alerts.length === 2 && /b@buyer.com/.test(alerts[1].alert.html));
round(70, { "x@r.com": { error: "Gmail 401", checked_at: "2026-12-22T07:10:00Z" } }); await w.reportGap(T + 70 * M); ck("a mailbox Gmail refuses is logged", trace.at(-1).kind === "reconcile_error" && trace.at(-1).text === "Gmail 401");
const b = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url), "utf8").replace(/\r/g, ""), act = b.slice(b.indexOf('if (a === "reconcile")'), b.indexOf('if (a === "cron")'));
ck("only gapCheck imports mail now; the alert still needs the server key", !/syncWindow|takeLock/.test(act) && /cron_key !== k\.value/.test(act) && /messages\/send/.test(act));
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
