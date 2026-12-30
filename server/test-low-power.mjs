/* test-low-power.mjs - 30 Dec 2026. LOW-POWER MODE in the mail page (weak PCs). The Windows app (rzDesktop.lowPower.on) or a small PC
   switches Light mode on by itself; then every web picture waits until it is near the screen, scrolling is not smooth, history pages are smaller.
   The Speed booster window shows "Low-power mode: on (automatic)" with an off switch. The person's own off always wins. M1 is untouched.
   Run: node server/test-low-power.mjs [other-app.html] */
import fs from "node:fs"; import path from "node:path";
import { boot, ck, done, ROOT } from "./app-harness.mjs";
const FILE = path.resolve(process.argv[2] || path.join(ROOT, "mail-app.html"));
const { browser, page, errs } = await boot(FILE);
const ctx = page.context();
async function open(init) {
  const p = await ctx.newPage(); const e = []; p.on("pageerror", x => e.push(String(x).slice(0, 160)));
  await p.addInitScript((I) => {
    try { localStorage.setItem("rugs-maint-ok", "1"); if (I.ls === null) localStorage.removeItem("rugs-lite"); else localStorage.setItem("rugs-lite", I.ls); } catch (x) {}
    if (I.mem) { Object.defineProperty(navigator, "deviceMemory", { get: () => I.mem }); Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 }); }
    window.__lp = []; if (I.desk !== undefined) window.rzDesktop = { version: 3, lowPower: { on: I.desk }, setLowPower: m => window.__lp.push(m), ask() {}, unread() {}, theme() {}, log() {} };
    window.__calls = []; window.fetch = async (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || "{}"); } catch (x) {} window.__calls.push(b);
      return new Response(JSON.stringify({ ok: true, now: new Date().toISOString(), threads: [], messages: [], activity: [], mailboxes: [] }), { status: 200, headers: { "content-type": "application/json" } }); };
  }, init);
  await p.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "domcontentloaded" }); await p.waitForTimeout(1500);
  return { p, e };
}
const HTML = '<html><body><p>Hi</p><img id="a" src="https://x.com/a.png" width="600" height="400"><img id="b" src="https://x.com/b.png"><img id="c" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><img id="d" src="cid:foo"></body></html>';
const lazy = async p => p.evaluate((h) => { const o = picHTML({ showPics: true, email: "a@b.com" }, h), d = new DOMParser().parseFromString(o, "text/html"), g = i => d.getElementById(i).getAttribute("loading"); return { a: g("a"), b: g("b"), c: g("c"), d: g("d") }; }, HTML);
const state = async p => p.evaluate(() => ({ lite: !!window.LITE, auto: !!window.LITE_AUTO }));

/* A. a normal PC: nothing changes */
let A = await open({ ls: null, mem: 0, desk: undefined }), a = await state(A.p);
ck("a normal PC: low-power is off", a.lite === false, a);
let la = await lazy(A.p); ck("a normal PC: only the picture with a stated size is lazy (as before)", la.a === "lazy" && la.b === null, la);
await A.p.evaluate(() => rzBoost()); await A.p.waitForTimeout(200);
let txt = await A.p.evaluate(() => (document.getElementById("lpLine") || {}).textContent || "none");
ck("a normal PC: the window says Low-power mode: off", /Low-power mode: off/.test(txt), txt);
ck("a normal PC: no pageerror", A.e.length === 0, A.e);
await A.p.close();

/* B. the Windows app says "weak PC": on by itself, 'automatic' */
let B = await open({ ls: null, mem: 0, desk: true }), b = await state(B.p);
ck("Windows app says weak: low-power is ON by itself", b.lite === true && b.auto === true, b);
let lb = await lazy(B.p); ck("low-power: every web picture is lazy (also without a size)", lb.a === "lazy" && lb.b === "lazy", lb);
ck("low-power: pictures inside the mail (cid:, data:) are left alone", lb.c === null && lb.d === null, lb);
ck("low-power: html has the slow-PC marks", await B.p.evaluate(() => document.documentElement.classList.contains("lite") && !!window.SLOW_PC));
ck("low-power: no smooth scrolling (CSS)", await B.p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior === "auto" && getComputedStyle(document.body).scrollBehavior === "auto"));
await B.p.evaluate(() => rzBoost()); await B.p.waitForTimeout(200);
txt = await B.p.evaluate(() => (document.getElementById("lpLine") || {}).textContent || "none");
ck("Settings line says: Low-power mode: on (automatic)", /Low-power mode: on \(automatic\)/.test(txt), txt);
ck("the off switch is there", await B.p.evaluate(() => !!document.querySelector("[data-boff]")));
/* history pages are smaller */
await B.p.evaluate(() => { PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin", login: "jatin@rugscreation.com", dept: "tp", role: "Executive", active: true, perm: {} }); DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" }); ME = "jatin"; TOKEN = "t"; try { LIVE = true; } catch (e) {} window.__rzAuthOk = true; window.__liveReady = true; window.__calls.length = 0; });
await B.p.evaluate(() => { loadMoreBox("tp", "page").catch(() => {}); }); await B.p.waitForTimeout(1500);
const mo = await B.p.evaluate(() => window.__calls.filter(c => c.action === "more").map(c => c.limit));
ck("low-power: history page asks for 200, not 500", mo.length >= 1 && mo.every(x => x === 200), mo);
/* the off switch: person's choice is saved, the Windows app is told, the page restarts */
await B.p.evaluate(() => { window.__nav = 0; });
await B.p.evaluate(() => document.querySelector("[data-boff]").click()); await B.p.waitForTimeout(150);
const sw = await B.p.evaluate(() => ({ ls: localStorage.getItem("rugs-lite"), lp: window.__lp }));
ck("off switch: saved as the person's choice", sw.ls === "0", sw);
ck("off switch: the Windows app is told 'off'", sw.lp.length === 1 && sw.lp[0] === "off", sw);
ck("low-power: no pageerror", B.e.length === 0, B.e);
await B.p.close();

/* C. the person's own off always wins, even when the Windows app says weak */
let C = await open({ ls: "0", mem: 0, desk: true }), c = await state(C.p);
ck("person switched it off: stays off although the app says weak", c.lite === false && c.auto === false, c);
await C.p.close();

/* D. a saved 'on' (Boost button, health check) is shown as chosen, not automatic */
let D = await open({ ls: "1", mem: 0, desk: false }), d = await state(D.p);
await D.p.evaluate(() => rzBoost()); await D.p.waitForTimeout(200);
txt = await D.p.evaluate(() => (document.getElementById("lpLine") || {}).textContent || "none");
ck("saved on: low-power is on, not 'automatic'", d.lite === true && d.auto === false && /on \(chosen\)/.test(txt), [d, txt]);
await D.p.close();

/* E. a small PC in the browser (4 GB, 4 threads): on by itself, as before this build */
let E = await open({ ls: null, mem: 4, desk: undefined }), e = await state(E.p);
ck("4 GB / 4 threads in a browser: on by itself", e.lite === true && e.auto === true, e);
await E.p.close();

/* F. the Boost button tells the Windows app 'on' (checked before the restart) */
let F = await open({ ls: null, mem: 0, desk: false });
await F.p.evaluate(() => rzBoost()); await F.p.waitForTimeout(150);
await F.p.evaluate(() => document.querySelector("[data-boost]").click()); await F.p.waitForTimeout(100);
const fl = await F.p.evaluate(() => window.__lp.slice());
ck("Boost now tells the Windows app 'on'", fl.length >= 1 && fl[0] === "on", fl);
await F.p.close();

/* G. the memory rule M1 and the source are untouched; only low-power parts changed */
const src = await page.evaluate(() => [...document.scripts].map(x => x.textContent).join(" "));
ck("M1: memory ceiling code is still there", await page.evaluate(() => typeof rzMemCap === "function"));
ck("smooth scroll: both scrollIntoView calls skip it in low-power", (src.match(/matches\|\|window\.LITE\?'auto':'smooth'/g) || []).length === 2 && !/matches\?'auto':'smooth'/.test(src));
ck("one copy of the mail logic: no second mail page was added", !fs.existsSync(path.join(ROOT, "mail-low.html")));
ck("base page had no pageerror", errs.length === 0, errs);
await browser.close(); done();
