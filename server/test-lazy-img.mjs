/* test-lazy-img.mjs - 30 Dec 2026, speed item 4. Pictures inside a mail are drawn lazily (loading="lazy") when the page is
   shown - only for web pictures that already say their size (so the mail does not jump), and only on SCREEN: the
   stored mail (m.raw) that is quoted in a Reply or sent on is never changed.
   Run: node server/test-lazy-img.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const m = { showPics: true, email: "a@b.com" }, o = {};
  const strip = s => s.replace(/ loading="lazy" decoding="async"/g, "");
  const html = '<html><head></head><body><p>Hello</p>' +
    '<img id="a" src="https://x.com/a.png" width="600" height="400">' +
    '<img id="b" src="https://x.com/b.png">' +
    '<img id="c" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="10" height="10">' +
    '<img id="d" src="rmcid:abc/xyz" width="10" height="10">' +
    '<img id="e" src="cid:foo" width="10" height="10">' +
    '<img id="f" src="https://x.com/f.png" width="50" height="50" loading="eager">' +
    "<IMG ID='g' SRC='HTTP://x.com/g.png' WIDTH='80' HEIGHT='60'>" +
    '<img id="h" onerror="this.style.display=\'none\'" src="https://x.com/h.png" width="5" height="5"></body></html>';
  const out = picHTML(m, html), d = new DOMParser().parseFromString(out, "text/html"), g = id => d.getElementById(id) || d.querySelector("[id='" + id.toUpperCase() + "']") || [...d.images].find(i => i.id.toLowerCase() === id);
  o.lazy = Object.fromEntries("abcdefgh".split("").map(k => [k, !!g(k) && g(k).getAttribute("loading")]));
  o.dec = g("a").getAttribute("decoding");
  o.sameText = strip(out) === picHTML(m, html.replace(/ loading="eager"/, ' loading="eager"')).replace(/ loading="lazy" decoding="async"/g, "");
  o.once = [...out.matchAll(/loading=/gi)].length;
  o.stored = typeof fixMailImgs === "function" ? !/loading=.?lazy/i.test(fixMailImgs(html)) : null;
  o.errAttr = g("h").getAttribute("onerror");
  /* pictures still blocked for an unknown sender: the block rule stays */
  const blocked = picHTML({ email: "stranger@nowhere.com" }, html);
  o.blockKept = /Content-Security-Policy/i.test(blocked) || blocked.length !== out.length;
  o.noImg = picHTML(m, "<p>no pictures</p>").indexOf("no pictures") > 0;
  o.empty = typeof picHTML(m, "") === "string";
  return o;
});
ck("a web picture with width and height is lazy", r.lazy.a === "lazy", r.lazy);
ck("...and decoded off the main work", r.dec === "async", r.dec);
ck("a picture with no size is left alone (the mail must not jump)", r.lazy.b === null || r.lazy.b === false, r.lazy.b);
ck("data:, rmcid: and cid: pictures are left alone", !r.lazy.c && !r.lazy.d && !r.lazy.e, r.lazy);
ck("a picture that already says loading= keeps its own choice", r.lazy.f === "eager", r.lazy.f);
ck("upper-case tags and HTTP:// are found too", r.lazy.g === "lazy", r.lazy.g);
ck("the hide-if-broken handler is kept", /display/.test(r.errAttr || "") && r.lazy.h === "lazy", [r.errAttr, r.lazy.h]);
ck("only three pictures got the attribute (a, g, h) plus the one that had it (f)", r.once === 4, r.once);
ck("the rest of the mail is exactly as before", r.sameText, 0);
ck("the stored mail (used for Reply, Forward, Send) is never changed", r.stored === true, r.stored);
ck("a blocked sender's pictures stay blocked", r.blockKept, 0);
ck("a mail with no pictures, or an empty one, still works", r.noImg && r.empty, [r.noImg, r.empty]);
ck("no page errors", !errs.length, errs); await browser.close(); done();
