/* Bug #92: a long PDF keeps only the pages near the screen drawn (node server/test-pdf-pages-92.mjs [app file]). */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
await page.evaluate(() => {
  window.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: Promise.resolve({ numPages: 60, destroy() {}, getPage: async () => ({ getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }), render: () => ({ promise: Promise.resolve() }) }) }) }) };
  const el = document.createElement("div"); el.id = "t92"; el.style.cssText = "position:fixed;left:0;top:0;width:700px;height:600px;z-index:999999;background:#fff"; document.body.appendChild(el);
  window.rzPdfMount(el, new Uint8Array(4), "a.pdf");
});
await page.waitForTimeout(900);
const count = () => page.evaluate(() => document.querySelectorAll("#t92 canvas").length);
const go = async f => { await page.evaluate(f => { const sc = document.querySelector("#t92 .pdfv-sc"); sc.scrollTop = sc.scrollHeight * f; }, f); await page.waitForTimeout(250); };
ck("the first pages are drawn", await count() > 0, await count());
for (let i = 1; i <= 20; i++) await go(i / 20);
const n = await count();
ck("after reading to the end only nearby pages stay drawn", n > 0 && n <= 8, n);
await go(0); await page.waitForTimeout(300);
const first = await page.evaluate(() => !!document.querySelector('#t92 .pdfv-pg1[data-p="1"] canvas'));
ck("going back draws the first page again", first);
ck("no page errors", !errs.length, errs);
await browser.close(); done();
