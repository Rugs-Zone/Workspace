/* Phase 3 #148 (opening page had no deadline) and #149 (net light green without any measurement).
   Run: node server/test-phase3-net-148-149.mjs [other-app.html] */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const out = {};
  // 149
  Object.defineProperty(navigator, "connection", { value: undefined, configurable: true });
  S.lastSync = 0; const a = rzNetLevel(); out.none = a.l + "|" + a.t;
  S.lastSync = Date.now(); const b = rzNetLevel(); out.fresh = b.l + "|" + b.t;
  Object.defineProperty(navigator, "connection", { value: { rtt: 100, downlink: 10, effectiveType: "4g", addEventListener() {} }, configurable: true });
  S.lastSync = 0; const c = rzNetLevel(); out.figures = c.l + "|" + c.t;
  Object.defineProperty(navigator, "connection", { value: { rtt: 2000, downlink: 10, effectiveType: "4g", addEventListener() {} }, configurable: true });
  const d = rzNetLevel(); out.weak = d.l + "|" + d.t;
  // 148
  const st = window.setTimeout; window.setTimeout = (f, ms, ...x) => st(f, ms === 45000 ? 200 : ms, ...x);
  window.fetch = (u, o) => new Promise((res, rej) => { o && o.signal && o.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError"))); });
  TOKEN = TOKEN || "x"; window.__rzAuthOk = true;
  out.boot = await Promise.race([api("boot").then(() => "answered", e => "error:" + e.message), new Promise(r => st(() => r("hung"), 2500))]);
  window.setTimeout = st;
  return out;
});
ck("no figures and no recent mail check: grey 'Net checking', not green", r.none === "grey|Net checking", r.none);
ck("a mail check that worked just now: green", r.fresh === "green|Net good", r.fresh);
ck("real figures still decide (good)", r.figures === "green|Net good", r.figures);
ck("real figures still decide (weak)", r.weak === "red|Net weak", r.weak);
ck("a hung opening request ends with the slow-server message", r.boot === "error:Server is slow - no answer in 45 seconds", r.boot);
ck("no page errors", !errs.length, errs); await browser.close(); done();
