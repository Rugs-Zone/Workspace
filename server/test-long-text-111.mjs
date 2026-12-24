/* test-long-text-111.mjs - 24 Dec 2026, bug 111: a long text preview must say that it shows only the first part. */
import { boot, ck, done } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path"; import { ROOT } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), said = () => /Only the first part/.test(document.body.innerText), clear = () => document.querySelectorAll("#layer > *, .cfview").forEach(e => e.remove());
  const long = "a".repeat(250000), short = "short text";
  attBytes = async (b, g, n) => ({ u8: new TextEncoder().encode(n === "big.txt" ? long : short), mime: "text/plain" });
  previewAtt("m", "g", "big.txt"); await wait(600); const a = said(), len = Math.max(0, ...[...document.querySelectorAll("pre")].map(e => e.textContent.length)); clear();
  previewAtt("m", "g", "small.txt"); await wait(600); const b = said(); clear();
  cfView(new File([long], "big.txt", { type: "text/plain" })); await wait(900); const c = said(); clear();
  cfView(new File([short], "small.txt", { type: "text/plain" })); await wait(900); const d = said(); clear();
  return { a, len, b, c, d };
});
ck("a long attachment preview says it is only the first part", r.a && r.len >= 200000 && r.len < 200200, r);
ck("a short one says nothing", r.b === false && r.d === false, r);
ck("the same for a file being attached", r.c, r);
ck("the second viewer says it too", /slice\(0, 300000\)[\s\S]{0,200}Only the first part/.test(fs.readFileSync(path.join(ROOT, "mail-v2.js"), "utf8")), "mail-v2.js");
ck("no page errors", !errs.length, errs); await browser.close(); done();
