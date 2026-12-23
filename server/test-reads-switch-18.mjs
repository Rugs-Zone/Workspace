/* test-reads-switch-18.mjs - 23 Dec 2026, bug 18: after switching user, the previous user's read marks must not show or be
   saved as mine. Run: node server/test-reads-switch-18.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {}, box = "teampulse@rugscreation.com";
  const long = Date.now() - 1000;
  /* Jatin has read "a" and marked "b" unread; Ashish has no marks of his own for either */
  window.__reply.myReads = b => ({ ok: true, now: Date.now(), rows: TOKEN === "t" ? [{ m: box, t: "a", at: Date.now() + 1000, u: false }, { m: box, t: "b", at: long, u: true }, { m: "*", t: "*", at: 1, u: false }].map(x => x.t === "*" ? { t: "*", at: 1 } : x) : [{ t: "*", at: 1 }] });
  mk("a"); mk("b");
  const U = () => S.threads.map(t => t.id.slice(3) + ":" + (t.unread ? 1 : 0)).join(" ");
  await wait(4200); rzReadsSync(); o.jatin = U(); o.marksJ = rzReads().marks;
  /* Jatin clicks "a" as unread, then the screen is switched to Ashish before the mark is sent */
  window.__calls.length = 0; S.threads[0].unread = true; rzReadsSync();
  TOKEN = "t2"; ME = "ashish"; S.threads = []; mk("a"); mk("b"); rzReadsSync();
  o.atOnce = rzReads(); o.ashishNow = U(); await wait(1200);
  o.saved = window.__calls.filter(x => x.action === "myRead").map(x => x.token + ":" + x.items.length).join();
  await wait(100); o.loaded = window.__calls.some(x => x.action === "myReads" && x.token === "t2" && !x.since);
  return o;
});
ck("(Jatin's own marks are applied)", r.marksJ >= 2 && /a:0/.test(r.jatin) && /b:1/.test(r.jatin), [r.jatin, r.marksJ]);
ck("after the switch the previous user's marks are gone", r.atOnce.marks === 0, r.atOnce);
ck("the new user sees the shared value, not the other person's marks", r.ashishNow === "a:0 b:0", r.ashishNow);
ck("an unsent mark of the previous user is not saved as the new user's", r.saved === "", r.saved);
ck("the new user's marks are fetched from the beginning, without waiting a minute", r.loaded, r.loaded);
ck("no page errors", !errs.length, errs); await browser.close(); done();
