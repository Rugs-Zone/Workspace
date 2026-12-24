/* test-named-pic-101.mjs - 24 Dec 2026, bug 101: writing a picture's name in the text must not hide the attachment. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const a = { name: "rug photo.jpg", mime: "image/jpeg", size: 900000 }, shown = raw => attSplit({ raw, atts: [a] }).show.length;
  return { words: shown('<p>Please see rug photo.jpg attached, also rug%20photo.jpg</p>'), alt: shown('<img src="https://x/y.png" alt="rug photo.jpg">'),
    src: shown('<img src="https://x/files/rug%20photo.jpg">'), cid: shown('<img src="cid:rug photo.jpg@01DA">'), rm: shown('<img src="data:image/gif;base64,R0" data-rmcid="rmcid:g1/rug%20photo.jpg@01DA">'),
    plain: shown('<div>[cid:rug photo.jpg@01DA]</div>'), bg: shown('<div style="background:url(\'cid:rug photo.jpg\')">x</div>') };
});
ck("a name written in the text does not hide the file", r.words === 1, r);
ck("nor in another picture's label", r.alt === 1, r);
ck("a picture the mail really draws is still not listed twice", r.src === 0 && r.cid === 0 && r.rm === 0 && r.plain === 0 && r.bg === 0, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
