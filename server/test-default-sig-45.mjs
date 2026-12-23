/* test-default-sig-45.mjs - 23 Dec 2026, bug 45: my default signature for replies and new mails must be the one in the mail. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), $q = s => document.querySelector("#layer " + s);
  S.sigs = { jatin: "Regards, Jatin MAIN" }; S.prefs = { sigs: [{ name: "Short", text: "JM SHORT" }], replySig: "x0", newSig: "" };
  const t = mk("a"), sig = () => [...document.querySelectorAll("#layer #cb [data-sig]")].map(e => e.textContent).join("|"), o = {};
  compose({ t }); await wait(900); o.reply = sig(); o.sel = $q("#cSig").value; document.querySelector("#layer").innerHTML = "";
  compose({}); await wait(900); o.neu = sig(); document.querySelector("#layer").innerHTML = "";
  S.prefs = { sigs: [{ name: "Short", text: "JM SHORT" }] }; compose({ t }); await wait(900); o.plain = sig(); document.querySelector("#layer").innerHTML = "";
  S.prefs = { sigs: [{ name: "Short", text: "JM SHORT" }], replySig: "x0" }; compose({ t, html: '<div>kept</div><div data-sig="1">OWN SIG</div>', draft: 0 }); await wait(900); o.draft = sig();
  return o;
});
ck("a reply carries my reply signature", /JM SHORT/.test(r.reply) && !/MAIN/.test(r.reply), r.reply);
ck("'No signature' for new mails means none", r.neu === "", r.neu);
ck("without a choice my own signature is used, as before", r.plain.length > 0 && !/SHORT/.test(r.plain), r.plain);
ck("a reopened draft keeps the signature it had", /OWN SIG/.test(r.draft) && !/SHORT/.test(r.draft), r.draft);
ck("no page errors", !errs.length, errs); await browser.close(); done();
