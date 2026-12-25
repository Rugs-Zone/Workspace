/* test-speed-8-send-all-waiting.mjs - 25 Dec 2026, Codex #161: Send all waiting really sends failed mail. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), o = {};
  const t = mk("a"); t.msgs.push({ gid: "", at: Date.now(), from: "me", ours: true, to: "buyer@x.com", sub: "Re: a", body: "hello", html: "<p>hello</p>", failed: true, failErr: "x", wasNew: false });
  window.__calls.length = 0; rzSendReceive(); await wait(100);
  document.querySelector('[data-sr="send"]').click(); await wait(600);
  o.sends = window.__calls.filter(x => x.action === "send").length; o.stillFailed = t.msgs.filter(m => m.failed).length;
  return o;
});
ck("the failed mail is sent again", r.sends === 1, r);
ck("it is no longer marked failed", r.stillFailed === 0, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
