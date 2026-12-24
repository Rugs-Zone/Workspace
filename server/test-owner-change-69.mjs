/* test-owner-change-69.mjs - 24 Dec 2026, bug 69: any change of owner must count as a change of the list. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const t = mk("a", {}, ["one"]), fp = o => { t.owner = o; return mailFp(); };
  const u1 = "7f3a1c2e-1111-4a5b-9c0d-000000000001", u2 = "7f3a1c2e-2222-4a5b-9c0d-000000000002";
  return { u1: fp(u1), u2: fp(u2), again: fp(u2), a: fp("ashish"), b: fp("anjali"), none: fp(""), num: fp(12), num2: fp(13) };
});
ck("two IDs of the same length and first letter differ", r.u1 !== r.u2 && r.a !== r.b, r);
ck("the same owner gives the same value", r.u2 === r.again, r);
ck("no owner, and number IDs, are told apart too", r.none !== r.a && r.num !== r.num2, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
