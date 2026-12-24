/* test-zip-names-87.mjs - 24 Dec 2026, bug 87: Download all must never put two files under one name in the ZIP. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), names = [];
  window.JSZip = class { constructor() { this.files = {}; } file(n) { names.push(n); this.files[n] = 1; } generateAsync() { return Promise.resolve(new Blob(["z"])); } };
  window.loadJS = () => Promise.resolve();
  window.__reply.attachment = () => ({ b64: "aGk=" });
  HTMLAnchorElement.prototype.click = function () {};
  const t = mk("a", {}, ["one", "two", "three", "four"]);
  ["po (1).pdf", "po.pdf", "po.pdf", "PO.pdf"].forEach((n, i) => { t.msgs[i].atts = [{ name: n, size: 100 + i, mime: "application/pdf" }]; t.msgs[i].hasAtt = true; });
  openId = t.id; render(); await wait(400);
  let b = document.querySelector("[data-olzip]");
  if (!b) { const x = document.createElement("button"); x.setAttribute("data-olzip", ""); document.querySelector("#read").appendChild(x); b = x; }
  b.click(); await wait(1500);
  return names;
});
const low = r.map(n => n.toLowerCase());
ck("all four files are in the ZIP", r.length === 4, r);
ck("no name is used twice (Windows also ignores capitals)", new Set(low).size === low.length, r);
ck("a normal name is left as it is", r.includes("po (1).pdf") && r.includes("po.pdf"), r);
ck("no page errors", !errs.length, errs); await browser.close(); done();
