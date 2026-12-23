/* test-att-mem-20.mjs - 23 Dec 2026, bug 20: downloaded attachments must be counted in the memory the app holds.
   Run: node server/test-att-mem-20.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  window.__reply.attachment = () => ({ b64: btoa("x".repeat(300000)), mime: "application/pdf" });
  await attBytes("teampulse@rugscreation.com", "g1", "a.pdf", 0);
  return { size: Object.values(ATT_SZ).reduce((a, b) => a + b, 0), held: Object.keys(ATTB).length };
});
ck("a 300,000 byte file counts as 300,000 bytes", r.size === 300000, r.size);
ck("the file is held", r.held === 1, r.held);
ck("no page errors", !errs.length, errs); await browser.close(); done();
