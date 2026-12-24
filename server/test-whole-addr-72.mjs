/* test-whole-addr-72.mjs - 24 Dec 2026, bug 72: "sent to me" must compare whole addresses (an@ is not shubhan@). */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const me = myAddrs()[0].toLowerCase(), [n, d] = me.split("@"), t = s => ({ to: [], msgs: [{ to: s, cc: "" }] });
  return { exact: toMe(t(me)), named: toMe(t('"A B" <' + me.toUpperCase() + ">, x@y.com")), cc: toMe({ to: [], msgs: [{ to: "x@y.com", cc: me }] }), listed: toMe({ to: [me], msgs: [] }),
    longer: toMe(t("zz" + me)), tail: toMe(t(n + "@" + d + ".in")), other: toMe(t("x@y.com")) };
});
ck("my own address still counts (To, name form, Cc)", r.exact && r.named && r.cc && r.listed, r);
ck("an address that only ends like mine does not", r.longer === false, r);
ck("nor one that only starts like mine", r.tail === false && r.other === false, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
