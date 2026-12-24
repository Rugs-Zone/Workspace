/* test-eml-cut-102.mjs - 24 Dec 2026, bug 102: an attached mail's text must not be cut where it merely looks like a part border. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const open = L => emlParse(new TextEncoder().encode(L.join("\r\n")));
  const a = open(['Subject: s', 'Content-Type: multipart/mixed; boundary=b1', '', '--b1', 'Content-Type: text/plain', '', 'Price list --b1 applies to all.', '--b10 is not a border either', 'Last line.', '--b1', 'Content-Type: text/plain; name=a.txt', '', 'file', '--b1--', '']);
  const b = open(['Subject: s', 'Content-Type: multipart/mixed; boundary="x"', '', '--x', 'Content-Type: multipart/alternative; boundary="x_alt"', '', '--x_alt', 'Content-Type: text/plain', '', 'plain words', '--x_alt', 'Content-Type: text/html', '', '<p>rich words</p>', '--x_alt--', '--x--', '']);
  return { text: a.text, files: a.atts.map(x => x.name + ":" + x.bin), html: b.html, plain: b.text, extra: b.atts.length };
});
ck("the whole text is there", /applies to all\./.test(r.text) && /--b10 is not a border/.test(r.text) && /Last line\./.test(r.text), r.text);
ck("the file after it is still found, unchanged", r.files.join() === "a.txt:file", r.files);
ck("a border that begins like another one is kept apart", r.html === "<p>rich words</p>" && r.plain === "plain words" && r.extra === 0, r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
