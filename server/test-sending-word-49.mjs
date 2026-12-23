/* test-sending-word-49.mjs - 23 Dec 2026, bug 49: nothing may say "Sent" before the server has confirmed. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector(s), said = [], _t = toast; toast = function (m) { said.push(String(m)); return _t.apply(this, arguments); };
  window.__reply.send = () => new Promise(() => {});
  const t = mk("a"); openId = t.id; render(); await wait(100);
  $q("#qr").value = "hello"; $q("[data-qsend]").click(); await wait(500);
  $q("#qr").value = "hello again"; $q("#qrP").value = "samples"; $q("#qrD").value = "2027-01-05"; $q("[data-qsend]").click(); await wait(500);
  return { said };
});
ck("while the server has not answered, nothing says Sent", !r.said.some(x => /^Sent\b|Delivered/.test(x)), r.said);
ck("it says it is being sent", r.said.some(x => /^Sending/.test(x)), r.said);
ck("no page errors", !errs.length, errs); await browser.close(); done();
