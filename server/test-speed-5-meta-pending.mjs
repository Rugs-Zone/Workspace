/* test-speed-5-meta-pending.mjs - 25 Dec 2026, Codex #147: a failed folder/status save stays pending and is sent again. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  window.__reply.meta = b => { throw new Error("offline"); };
  const t = mk("a"); await wait(300); metaSaved[t.id] = JSON.stringify(metaOf(t));
  t.status = "done"; flushNow(); await wait(300);
  o.dirtyAfterFail = metaSaved[t.id] !== JSON.stringify(metaOf(t));
  let sent = 0; window.__reply.meta = b => { sent++; return { ok: true, n: b.changes.length }; };
  await wait(2600); o.resent = sent; o.cleanAfter = JSON.parse(metaSaved[t.id]).status === "done"; o.statusKept = t.status; o.a = metaSaved[t.id]; o.b = JSON.stringify(metaOf(t));
  return o;
});
ck("after a failed save the change is still marked unsaved", r.dirtyAfterFail, r);
ck("it is sent again by itself", r.resent >= 1 && r.cleanAfter, r);
ck("my status change was not reverted", r.statusKept === "done", r.statusKept);
ck("no page errors", !errs.length, errs); await browser.close(); done();
