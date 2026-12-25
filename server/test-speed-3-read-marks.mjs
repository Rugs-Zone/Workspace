/* test-speed-3-read-marks.mjs - 25 Dec 2026, Codex #139/#146: 605 read marks are all acknowledged, a failed save is retried. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  window.__reply.myReads = b => ({ ok: true, now: Date.now(), rows: [{ m: "*", t: "*", at: 1, u: false }] });
  const got = new Set(); let calls = 0, big = 0;
  window.__reply.myRead = b => { calls++; if (calls === 1) throw new Error("network down"); big = Math.max(big, b.items.length); b.items.forEach(x => got.add(x.tid)); return { ok: true, saved: b.items.length }; };
  for (let i = 0; i < 605; i++) mk("m" + i);
  await wait(4200); rzReadsSync();
  S.threads.forEach(t => { t.unread = !t.unread; }); rzReadsSync();
  o.queued = rzReadsPending();
  await wait(9000);
  o.left = rzReadsPending(); o.saved = got.size; o.big = big; o.calls = calls;
  return o;
});
ck("605 marks were queued", r.queued >= 600, r.queued);
ck("the first failed save lost nothing - all marks reach the server", r.saved >= 600 && r.left === 0, r);
ck("no request carries more than 200 marks", r.big <= 200, r.big);
ck("no page errors", !errs.length, errs); await browser.close(); done();
