/* Bug #99: a file that previews from the saved copy must also download (node server/test-load-one-99.mjs [app file]). */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const file = process.argv[2] || path.join(ROOT, "mail-app.html");
const { browser, page, errs } = await boot(file);
const r = await page.evaluate(async () => {
  window.__reply.attachment = () => ({ b64: btoa("hello"), mime: "text/plain" });
  await window.rzAttBytes("teampulse@rugscreation.com", "g1", "a.txt");
  window.__reply.attachment = () => ({ error: "Working offline" });
  let got = ""; window.saveFile = (d) => { got = new TextDecoder().decode(d); };
  attSave("teampulse@rugscreation.com", "g1", "a.txt"); await new Promise((s) => setTimeout(s, 600));
  return got;
});
ck("the previewed file downloads", r === "hello", r);
const n = (fs.readFileSync(file, "utf8").match(/api\('attachment'/g) || []).length;
ck("one loading function for attachments", n === 1, n);
ck("no page errors", !errs.length, errs); await browser.close(); done();
