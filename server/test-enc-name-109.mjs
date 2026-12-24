/* test-enc-name-109.mjs - 24 Dec 2026, bug 109: file names written in the encoded form must be read, not shown as part.pdf. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const part = d => ['--b', 'Content-Type: application/pdf', 'Content-Disposition: attachment; ' + d, '', 'x'];
  const eml = ['Subject: s', 'Content-Type: multipart/mixed; boundary=b', '', ...part("filename*=UTF-8''%E2%82%B9%20price%20list.pdf"),
    ...part("filename*0*=UTF-8''long%20na; filename*1*=me%20%C3%A9.pdf"), ...part('filename*0="plain "; filename*1="split.pdf"'), ...part('filename="ordinary.pdf"'), ...part("filename*=UTF-8''bad%zz.pdf"), '--b--', ''].join("\r\n");
  return emlParse(new TextEncoder().encode(eml)).atts.map(a => a.name);
});
ck("an encoded name is read", r[0] === "₹ price list.pdf", r);
ck("a name split in pieces is joined", r[1] === "long name é.pdf" && r[2] === "plain split.pdf", r);
ck("ordinary names are unchanged", r[3] === "ordinary.pdf", r);
ck("a damaged one still opens, as written", r.length === 5 && /bad/.test(r[4]), r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
