/* test-speed-9-search-pages.mjs - 25 Dec 2026, Codex #143/#144: an older search answer never overwrites a newer one; a failed next page keeps its place. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  document.querySelector("#q").value = "invoice";
  /* 1 - two requests for the same page; the newer answers first with more=true, the older answers last with more=false */
  let n = 0;
  window.__reply.find = async b => { const me = ++n; await wait(me === 1 ? 400 : 50); return { words: ["invoice"], threads: [], messages: [], activity: [], more: me === 2, text: true }; };
  serverFind("invoice", true, 0); await wait(10); serverFind("invoice", true, 0); await wait(700);
  o.moreAfterOverlap = FND.more;
  /* 2 - the next page fails: Show more stays and asks for the same page again */
  window.__reply.find = async b => { throw new Error("offline"); };
  FND.off = 0; FND.more = true; serverFind("invoice", true, 500); await wait(300);
  o.afterFail = { more: FND.more, off: FND.off, err: FND.err };
  const asked = []; window.__reply.find = async b => { asked.push(b.offset); return { words: ["invoice"], threads: [], messages: [], activity: [], more: false, text: true }; };
  serverFind("invoice", true, (FND.off || 0) + 500); await wait(300); o.retryOffset = asked[0];
  return o;
});
ck("an older answer does not take away Show more", r.moreAfterOverlap === true, r.moreAfterOverlap);
ck("a failed next page keeps Show more, no error banner", r.afterFail.more === true && r.afterFail.err === "", r.afterFail);
ck("retry asks for the same page (offset 500), not page one", r.retryOffset === 500, r.retryOffset);
ck("no page errors", !errs.length, errs); await browser.close(); done();
