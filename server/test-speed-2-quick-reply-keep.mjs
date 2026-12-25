/* test-speed-2-quick-reply-keep.mjs - 25 Dec 2026, Codex #160: Quick reply text survives switching rows. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector(s);
  const A = mk("a"), B = mk("b"); const o = {};
  openId = A.id; render(); await wait(100);
  $q("#qr").value = "typed on A"; $q("#qrP").value = "promise A"; $q("#qr").dispatchEvent(new Event("input", { bubbles: true })); await wait(400);
  openId = B.id; render(); await wait(100); o.onB = $q("#qr") ? $q("#qr").value : "(none)";
  openId = A.id; render(); await wait(100); o.backA = $q("#qr").value; o.promA = $q("#qrP").value;
  o.any = rzQrAny();
  $q("#qrD").value = "2027-01-05"; $q("[data-qsend]").click(); await wait(500);
  openId = B.id; render(); await wait(50); openId = A.id; render(); await wait(100);
  o.afterSend = $q("#qr").value; o.anyAfter = rzQrAny();
  return o;
});
ck("B has its own empty box", r.onB === "", r.onB);
ck("back on A the text returns", r.backA === "typed on A" && r.promA === "promise A", r);
ck("Boost sees unsent text", r.any === true, r.any);
ck("after sending, nothing is restored", r.afterSend === "" && r.anyAfter === false, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
