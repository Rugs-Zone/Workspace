/* test-lj-pictures-43.mjs - 23 Dec 2026, bug 43: pictures may only be taken out of a mail to light-living.com when it
   would really pass their limit of 100 parts - otherwise everybody keeps them. Run: node server/test-lj-pictures-43.mjs */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const imgs = n => Array.from({ length: n }, (_, i) => '<img src="cid:p' + i + '">').join(""), left = h => (h.match(/<img/g) || []).length;
  const send = (to, n, files, cc) => left(ljSlim({ to, cc: cc || "", bcc: "", html: "<div>hi</div>" + imgs(n), files: Array(files || 0).fill({}) }));
  return { few: send("a@light-living.com", 3), mixed: send("b@buyer.com", 40, 5, "a@light-living.com"), many: send("a@light-living.com", 104), withFiles: send("a@light-living.com", 80, 15), other: send("b@buyer.com", 104) };
});
ck("a few pictures stay, also for light-living.com", r.few === 3, r.few);
ck("40 pictures and 5 files stay for everybody", r.mixed === 40, r.mixed);
ck("over the limit they are still taken out", r.many === 0, r.many);
ck("files count towards the limit too", r.withFiles === 0, r.withFiles);
ck("other domains are never touched", r.other === 104, r.other);
ck("no page errors", !errs.length, errs); await browser.close(); done();
