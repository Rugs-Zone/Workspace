/* Bug #81 test: forwarding a mail without files must not attach an older mail's file.
   Real browser, built mail-app.html (or MAIL_FILE=...), made-up mail, the server is faked, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const FILE = process.env.MAIL_FILE || path.join(ROOT, "mail-app.html");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + FILE, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
  ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
  window.__calls = []; window.__sent = [];
  window.api = api = function (a, p) { if (a === "attachment") { window.__calls.push(p.name); return Promise.resolve({ ok: true, b64: btoa("PDFDATA"), mime: "application/pdf", name: p.name }); }
    if (a === "send") { window.__sent.push((p.files || []).map(f => f.name).join(",")); return Promise.resolve({ ok: true, messageId: "fake1", threadId: "1" }); }
    return Promise.resolve({ ok: true, value: null, threads: [], messages: [], msgs: [], activity: [], n: 0 }); };
  /* one conversation: each mail is [file name or "", extra fields] */
  window.__mk = mails => { const at = Date.now() - 3600000;
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: ["teampulse@rugscreation.com"], sub: "PO", pre: "hi", last: at + mails.length * 1000, owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [], cats: [], flag: 0, pinned: 0, full: false,
      msgs: mails.map(([name, extra], i) => Object.assign({ gid: "g" + i, from: "Buyer", email: "b@buyer.com", at: at + i * 1000, subject: "PO", to: "teampulse@rugscreation.com", cc: "", body: "Mail " + i, atts: name ? [{ name, size: 7, mime: "application/pdf" }] : [], files: [], light: true }, extra || {})) }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render(); };
});
const wait = (ms = 500) => page.waitForTimeout(ms);
const open = async mails => { await page.evaluate(m => { document.getElementById("layer").innerHTML = ""; window.__calls = []; window.__sent = []; window.__mk(m); compose({ t: S.threads[0], fwd: true }); }, mails); await wait(900); };
const st = () => page.evaluate(() => ({ boxes: [...document.querySelectorAll("#layer [data-oatt]")].map(c => c.closest("label").textContent.trim().split(" ")[0] + (c.checked ? ":on" : ":off")).join(","),
  files: (document.querySelector("#layer #cat")?._olk || []).map(f => f.name).join(","), calls: window.__calls.join(","), note: document.querySelector("#layer .oatt > small")?.textContent || "" }));
let s;

await open([["OLD.pdf"], [""]]); s = await st();
ok("last mail has no file: nothing ticked", s.boxes === "OLD.pdf:off", JSON.stringify(s));
ok("last mail has no file: nothing downloaded or attached", s.calls === "" && s.files === "", JSON.stringify(s));
ok("the line under the list says which files are ticked", /mail you are forwarding/.test(s.note), s.note);
await page.evaluate(() => { const L = document.getElementById("layer"); L.querySelector("#ct").value = "x@buyer.com"; const ed = L.querySelector("#cb"); ed.innerHTML = "FYI"; ed.dispatchEvent(new Event("input", { bubbles: true })); L.querySelector("[data-send]").click(); }); await wait(1500);
const sent = await page.evaluate(() => JSON.stringify(window.__sent));
ok("Send then carries no file", sent === '[""]', sent);

await open([["OLD.pdf"], [""]]); await page.evaluate(() => document.querySelector('#layer [data-oatt="0"]').click()); await wait(); s = await st();
ok("an old file can still be ticked by hand", s.files === "OLD.pdf", JSON.stringify(s));

await open([["OLD.pdf"], ["NEW.pdf"]]); s = await st();
ok("last mail with a file: only its file", s.boxes === "OLD.pdf:off,NEW.pdf:on" && s.files === "NEW.pdf", JSON.stringify(s));

await open([["ONLY.pdf"]]); s = await st();
ok("single mail with a file: ticked", s.files === "ONLY.pdf", JSON.stringify(s));

await open([["OLD.pdf"], ["NEW.pdf"], ["", { gid: "", failed: true }]]); s = await st();
ok("a 'Not sent' reply at the end does not count", s.files === "NEW.pdf", JSON.stringify(s));

await open([["OLD.pdf"], ["NEW.pdf"], ["", { gid: "", sending: true }]]); s = await st();
ok("a reply still sending does not count", s.files === "NEW.pdf", JSON.stringify(s));

ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
