/* test-quick-clear-44.mjs - 23 Dec 2026, bug 44: after a quick reply is sent, its text must not stay in the box. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector(s);
  const t = mk("a"); openId = t.id; render(); await wait(100);
  $q("#qr").value = "thank you"; $q("#qrP").value = "samples"; $q("#qrD").value = "2027-01-05"; $q("[data-qsend]").click(); await wait(500);
  const o = { sent: window.__calls.filter(x => x.action === "send").length, box: $q("#qr") ? $q("#qr").value : "", p: $q("#qrP") ? $q("#qrP").value : "" };
  $q("#qr").value = "half written"; render(); await wait(100); o.kept = $q("#qr").value;
  $q("#qrP").value = "x"; $q("[data-qsend]").click(); await wait(200); o.refused = $q("#qr").value;
  return o;
});
ck("the reply is sent once", r.sent === 1, r.sent);
ck("the box and the promise are empty afterwards", r.box === "" && r.p === "", r);
ck("text I am still writing survives a redraw", r.kept === "half written", r.kept);
ck("a reply that is refused keeps its text", r.refused === "half written", r.refused);
ck("no page errors", !errs.length, errs); await browser.close(); done();
