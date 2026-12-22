/* Bug #82 test: "Forward as attachment" from a mail's menu must attach THAT mail.
   Real browser, built mail-app.html (or MAIL_FILE=...), made-up mail, the server is faked, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = process.env.MAIL_FILE || path.join(ROOT, "mail-app.html");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  window.__toasts = []; const t0 = window.toast; window.toast = toast = m => { window.__toasts.push(String(m)); return t0(m); };
  window.api = api = () => Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 });
  window.__mk = first => { const at = Date.now() - 3600000;
    const msg = i => ({ gid: "g" + i, from: "Buyer", email: "b@buyer.com", at: at + i * 1000, subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "TEXT-OF-MAIL-" + i, atts: [], files: [] });
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: at + 2000, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: true,
      msgs: [Object.assign(msg(0), first || {}), msg(1), msg(2)] }];
    openId = null; view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render(); };
});
const wait = (ms = 600) => page.waitForTimeout(ms);
const fresh = async first => { await page.evaluate(f => { document.getElementById("layer").innerHTML = ""; document.querySelector(".cmenu")?.remove(); window.__toasts = []; window.__mk(f); }, first); await wait(); };
const rightClick = async mi => page.evaluate(n => { const r = document.querySelector('.list .m[data-open][data-mi="' + n + '"]'); if (!r) return false; r.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 200 })); return true; }, mi);
const choose = async () => { await page.evaluate(() => document.querySelector('.cmenu [data-cm="fwdatt"]')?.click()); await wait(1500); };
/* which mail's text is inside the attached .eml */
const attached = () => page.evaluate(async () => { const f = document.querySelector("#layer #cat")?._olk?.[0]; if (!f) return ""; const t = await f.text(); const b = t.split("\r\n\r\n").slice(1).join("").replace(/\s/g, ""); return (decodeURIComponent(escape(atob(b))).match(/TEXT-OF-MAIL-\d|FOLDED-FULL-TEXT|SHORT-PREVIEW/) || ["?"])[0]; });
const toasts = () => page.evaluate(() => window.__toasts.join(" / "));
let a;

await fresh(); ok("right-click menu opens on the oldest mail's row", await rightClick(0), "no row with data-mi=0");
await choose(); a = await attached(); ok("oldest row: that mail is attached", a === "TEXT-OF-MAIL-0", a);
await fresh(); await rightClick(1); await choose(); a = await attached(); ok("middle row: that mail is attached", a === "TEXT-OF-MAIL-1", a);
await fresh(); await rightClick(2); await choose(); a = await attached(); ok("latest row: the latest mail is attached", a === "TEXT-OF-MAIL-2", a);

await fresh(); await page.focus('.list .m[data-open][data-mi="0"]'); await page.keyboard.press("Shift+F10"); await wait(300); await choose(); a = await attached();
ok("keyboard menu (Shift+F10): that mail is attached", a === "TEXT-OF-MAIL-0", a);

await page.evaluate(() => { window.__ol = window.openLight; window.openLight = openLight = (t, l) => setTimeout(() => l.forEach(m => { m.body = "FOLDED-FULL-TEXT"; m.light = false; }), 300); });
await fresh({ light: true, body: "SHORT-PREVIEW" }); await rightClick(0); await choose(); await wait(1200); a = await attached();
ok("folded old mail: its full text is loaded first", a === "FOLDED-FULL-TEXT", a);

await page.evaluate(() => { window.openLight = openLight = (t, l) => setTimeout(() => l.forEach(m => { m.lfail = true; }), 200); });
await fresh({ light: true, body: "SHORT-PREVIEW" }); await rightClick(0); await choose(); await wait(1200); a = await attached();
ok("folded mail that cannot be loaded: no short preview is attached", a === "" && /nothing was attached/.test(await toasts()), a + " | " + await toasts());
await page.evaluate(() => { window.openLight = openLight = window.__ol; });

await fresh(); await rightClick(0); await page.evaluate(() => S.threads[0].msgs.shift()); await choose(); a = await attached();
ok("clicked mail gone meanwhile: nothing attached", a === "" && /nothing was attached/.test(await toasts()), a + " | " + await toasts());

await fresh();
await page.evaluate(() => { openId = "tp:1"; render(); }); await wait();
await page.evaluate(() => { const h = document.querySelector('#read article.mail[id$="-0"] header'); if (h && !h.querySelector("[data-olkmore]")) h.click(); }); await wait();
const more = await page.evaluate(() => { const b = document.querySelector('#read article.mail[id$="-0"] [data-olkmore]'); if (b) b.click(); return !!b; });
ok("the open mail has its own More button", more, "no button on the oldest mail");
await wait(300); await choose(); a = await attached(); ok("More button on the oldest open mail: that mail is attached", a === "TEXT-OF-MAIL-0", a);

ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
