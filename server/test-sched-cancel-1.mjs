/* Bug #1 test: a cancelled scheduled mail must not be sent, and a cancel that is too late must say so.
   Part A runs the real server code cut out of the bundle (or BUNDLE_FILE=...) against a made-up table.
   Part B runs the built app (or MAIL_FILE=...) in a real browser with a faked server. Nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };

/* ---- A: server ---- */
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(ROOT, "server/local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
class E extends Error { constructor(m, c) { super(m); this.code = c; } }
function fakeDb(rows, hooks = {}) {
  return { from(table) {
    const q = { f: [], op: "select", ret: false, one: false,
      select() { if (q.op === "update") q.ret = true; return q; }, update(v) { q.op = "update"; q.vals = v; return q; },
      eq(c, v) { q.f.push(r => r[c] === v); return q; }, lte(c, v) { q.f.push(r => r[c] <= v); return q; }, order() { return q; }, limit() { return q; }, maybeSingle() { q.one = true; return q; },
      then(res, rej) { return Promise.resolve().then(() => {
        if (table === "rm_users") return { data: { id: "u1", active: true }, error: null };
        const hit = rows.filter(r => q.f.every(f => f(r)));
        if (q.op === "update") { if (hooks.updateError && hooks.updateError(q.vals)) return { data: null, error: { message: "db down" } };
          hit.forEach(r => Object.assign(r, q.vals)); return { data: q.ret ? hit.map(r => ({ id: r.id })) : null, error: null }; }
        const got = hit.map(r => ({ ...r })); if (hooks.afterList && !q.one) { hooks.afterList(rows); hooks.afterList = null; }
        return { data: q.one ? got[0] || null : got, error: null }; }).then(res, rej); } };
    return q; } };
}
const past = new Date(Date.now() - 60000).toISOString();
const row = (id, status = "waiting", user = "u1") => ({ id, user_id: user, status, send_at: past, payload: { to: "x@buyer.com", subject: "PO " + id } });
const run = async (rows, hooks, onSend) => { const sent = [];
  const sendScheduled = new Function("sb", "send", "E", "DEADLINE_MS", cut("async function sendScheduled(t0) {", "var low = ") + "return sendScheduled;")(fakeDb(rows, hooks), async (u, p) => { sent.push(p.subject); if (onSend) onSend(rows); }, E, 25000);
  const n = await sendScheduled(Date.now()); return { sent: sent.join(","), n, status: rows.map(r => r.status).join(",") }; };
const cancel = async (rows, id, hooks) => {
  const fn = new Function("sb", "E", "u", "p", "return (async () => { switch ('scheduledCancel') { " + cut('case "scheduledCancel": {', 'case "inlineImg": {') + " } })();");
  try { const r = await fn(fakeDb(rows, hooks), E, { id: "u1" }, { id }); return { ok: !!r.ok, msg: "", status: rows.map(x => x.status).join(",") }; }
  catch (e) { return { ok: false, msg: e.message, status: rows.map(x => x.status).join(",") }; } };
let r;
r = await run([row(1)], { afterList: rows => { rows[0].status = "cancelled"; } });
ok("cancelled just before sending: not sent", r.sent === "" && r.status === "cancelled", JSON.stringify(r));
r = await run([row(1), row(2)], {}, rows => { if (rows[1].status === "waiting") rows[1].status = "cancelled"; });
ok("second mail cancelled while the first is going: only the first goes", r.sent === "PO 1" && r.status === "sent,cancelled", JSON.stringify(r));
r = await run([row(1)], { afterList: rows => { rows[0].status = "sending"; } });
ok("already taken by another run: not sent twice", r.sent === "", JSON.stringify(r));
r = await run([row(1)], { updateError: v => v.status === "sending" });
ok("the mark cannot be saved: not sent, still waiting", r.sent === "" && r.status === "waiting", JSON.stringify(r));
r = await run([row(1)], {});
ok("an ordinary due mail is sent once", r.sent === "PO 1" && r.n === 1 && r.status === "sent", JSON.stringify(r));
r = await cancel([row(1)], 1); ok("cancel a waiting mail: cancelled", r.ok && r.status === "cancelled", JSON.stringify(r));
r = await cancel([row(1, "sending")], 1); ok("cancel while it is being sent: says too late", !r.ok && /Too late/.test(r.msg) && r.status === "sending", JSON.stringify(r));
r = await cancel([row(1, "sent")], 1); ok("cancel after it was sent: says too late", !r.ok && /Too late/.test(r.msg), JSON.stringify(r));
r = await cancel([row(1, "cancelled")], 1); ok("cancel pressed twice: still fine", r.ok, JSON.stringify(r));
r = await cancel([row(1, "waiting", "u2")], 1); ok("another person's mail is not touched", !r.ok && /not found/.test(r.msg) && r.status === "waiting", JSON.stringify(r));
r = await cancel([row(1)], 1, { updateError: () => true }); ok("database error: does not claim it was cancelled", !r.ok && r.status === "waiting", JSON.stringify(r));

/* ---- B: app ---- */
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  document.getElementById("login").hidden = true; document.body.classList.remove("signedout"); window.__liveReady = true;
  window.__st = "waiting"; window.__toasts = []; const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
  window.api = api = a => { if (a === "scheduledList") return Promise.resolve({ items: [{ id: 1, subject: "PO 1", to: "x@buyer.com", mailbox: "teampulse@rugscreation.com", status: window.__st, send_at: new Date().toISOString() }] });
    if (a === "scheduledCancel") { window.__st = "sent"; return Promise.reject(new Error("Too late - it is already being sent or was sent")); }
    return Promise.resolve({ ok: true }); };
  scheduledDlg();
});
await page.waitForTimeout(500);
await page.evaluate(() => document.querySelector("#layer [data-cx]").click()); await page.waitForTimeout(600);
const ui = await page.evaluate(() => ({ toasts: window.__toasts.join(" / "), cancelButtons: document.querySelectorAll("#layer [data-cx]").length, body: document.querySelector("#layer .body").textContent }));
ok("app shows the too-late message", /Too late/.test(ui.toasts) && !/will not be sent/.test(ui.toasts), JSON.stringify(ui));
ok("app reloads the list to the true state", ui.cancelButtons === 0 && /Sent/.test(ui.body), JSON.stringify(ui));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
