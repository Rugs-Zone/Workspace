/* test-im-convert-40.mjs - 23 Dec 2026, bug 40: closing a new internal mail and opening a normal one must not turn the
   normal one into internal mail or wipe its text. Run: node server/test-im-convert-40.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), dlg = () => document.querySelector("#layer .dlg");
  rzInternalMail(); await wait(30); document.querySelector("#layer").innerHTML = ""; compose({}); await wait(20);
  document.querySelector("#layer #cb").innerHTML = "my normal mail to a buyer"; await wait(1600);
  const o = { im: dlg().hasAttribute("data-im"), text: document.querySelector("#layer #cb").textContent, title: dlg().querySelector("header h3").textContent };
  document.querySelector("#layer").innerHTML = ""; rzInternalMail(); await wait(1600);
  o.own = dlg().hasAttribute("data-im") && /internal/i.test(dlg().querySelector("header h3").textContent);
  return o;
});
ck("the normal mail stays a normal mail", r.im === false && !/internal/i.test(r.title), r);
ck("its text is kept", r.text.includes("my normal mail to a buyer"), r.text);
ck("a new internal mail is still internal", r.own, r.own);
ck("no page errors", !errs.length, errs); await browser.close(); done();
