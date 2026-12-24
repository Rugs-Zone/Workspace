/* Bug #90: after the Drive copy every file of the mail must still be listed (node server/test-drive-files-90.mjs [app file]). */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const P = "application/pdf";
  const m = { gid: "g1", atts: [{ name: "PO.pdf", size: 5000, mime: P }, { name: "small.txt", size: 20, mime: "text/plain" }, { name: "Old mail.eml", size: 0, mime: "message/rfc822" }, { name: "same.pdf", size: 100, mime: P }, { name: "same.pdf", size: 200, mime: P }],
    files: [{ name: "PO.pdf", size: 5000, link: "https://drive/1" }, { name: "same.pdf", size: 200, link: "https://drive/2" }] };
  return window.rzAttShown(m).map(x => [x.name, x.size, x.link || ""].join("|"));
});
ck("every file is listed", r.length === 5, r);
ck("copied file has its Drive link", r.includes("PO.pdf|5000|https://drive/1"), r);
ck("file not copied is still there", r.includes("small.txt|20|") && r.includes("Old mail.eml|0|"), r);
ck("same name: the link goes to the right size", r.includes("same.pdf|200|https://drive/2") && r.includes("same.pdf|100|"), r);
ck("no page errors", !errs.length, errs);
await browser.close(); done();
