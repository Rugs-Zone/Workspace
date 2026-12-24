/* test-files-more-107.mjs - 24 Dec 2026, bug 107: the Files page must not silently stop at 300. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const t = mk("a", {}, ["one"]); t.msgs[0].atts = Array.from({ length: 705 }, (_, i) => ({ name: "po " + i + ".pdf", mime: "application/pdf", size: 500000 }));
  const rows = () => document.querySelectorAll("#flist .frow").length, more = () => document.querySelector("#flist [data-fmore]"), text = () => document.querySelector("#flist").textContent;
  app = "files"; render(); const a = { rows: rows(), said: /300 of 705/.test(text()) };
  more()?.click(); const b = rows(); more()?.click(); const c = { rows: rows(), more: !!more() };
  const i = document.querySelector("#fq"); i.value = "po 7"; i.oninput(); const d = { rows: rows(), more: !!more() };
  i.value = ""; i.oninput(); return { a, b, c, d, e: rows() };
});
ck("it shows 300 and says how many there are", r.a.rows === 300 && r.a.said, r.a);
ck("Show more reaches every file", r.b === 600 && r.c.rows === 705 && !r.c.more, r);
ck("a short result has no button, and a new search starts at 300", !r.d.more && r.d.rows < 300 && r.e === 300, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
