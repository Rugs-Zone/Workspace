/* test-full-promise-48.mjs - 23 Dec 2026, bug 48: going from Quick reply to the full editor keeps the promise and its date. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector(s);
  const t = mk("a"); openId = t.id; render(); await wait(100);
  $q("#qr").value = "will send"; $q("#qrP").value = "samples"; $q("#qrD").value = "2027-01-05"; $q("[data-full]").click(); await wait(900);
  return { body: $q("#layer #cb").textContent, p: $q("#layer #cp").value, d: $q("#layer #cpd").value };
});
ck("the text comes along", /will send/.test(r.body), r.body.slice(0, 80));
ck("the promise comes along", r.p === "samples", r.p);
ck("its date comes along", r.d === "2027-01-05", r.d);
ck("no page errors", !errs.length, errs); await browser.close(); done();
