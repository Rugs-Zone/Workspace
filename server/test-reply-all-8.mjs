/* Bug #8 test: Reply all on an OLDER mail keeps colleagues, the same as on the newest one (rule R41).
   Real browser on the built app (or MAIL_FILE=...), test mail only, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e))); page.on("dialog", d => d.accept());
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const reply = async (mi) => {
  await page.evaluate(n => {
    PEOPLE.length = 0; PEOPLE.push({ id: "jatin", name: "Jatin Munjal", login: "jatin@rugscreation.com", dept: "tp", role: "Manager", active: true, perm: {} });
    DEPTS.length = 0; DEPTS.push({ id: "tp", name: "Team Pulse", box: "teampulse@", color: "#ff5001" });
    ME = "jatin"; window.__liveReady = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout");
    const m = (gid, email, to, cc, extra) => ({ gid, from: email, email, at: Date.now() + +gid.slice(1), subject: "PO", to, cc, body: "x", atts: [], files: [], ...extra });
    S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", from: "Buyer", email: "b@buyer.com", to: [], sub: "PO", pre: "hi", last: Date.now(), owner: "jatin", status: "open", folder: "inbox", unread: false, hist: [],
      msgs: [m("g1", "b@buyer.com", "teampulse@rugscreation.com, shipping@rugscreation.com", "jatin@rugscreation.com, boss@buyer.com"),
        m("g2", "amy@buyer.com", "teampulse@rugscreation.com, b@buyer.com", "audit@rugscreation.com"),
        m("g3", "teampulse@rugscreation.com", "b@buyer.com", "accounts@rugscreation.com", { by: "jatin", ours: true }),
        m("g4", "b@buyer.com", "teampulse@rugscreation.com", "")] }];
    view = { type: "box", dept: "tp", folder: "inbox" }; app = "mail"; render();
    document.getElementById("layer").innerHTML = ""; openId = "tp:1"; FOC = n == null ? null : { id: "tp:1", mi: n, show: false };
    compose({ t: S.threads[0], all: true });
  }, mi);
  await page.waitForTimeout(500);
  return page.evaluate(() => ({ to: document.querySelector("#layer #ct").value, cc: document.querySelector("#layer #cc").value.split(/[,;]\s*/).filter(Boolean).sort().join(",") })); };
let s = await reply(0);
ok("older mail: colleague stays, only me and my mailbox left out", s.cc === "boss@buyer.com,shipping@rugscreation.com" && s.to === "b@buyer.com", JSON.stringify(s));
s = await reply(1);
ok("older mail from a second buyer person: the first one and the colleague stay", s.cc === "audit@rugscreation.com,b@buyer.com" && s.to === "amy@buyer.com", JSON.stringify(s));
s = await reply(2);
ok("older mail we sent: its colleague stays", s.cc.split(",").includes("accounts@rugscreation.com"), JSON.stringify(s));
s = await reply(null);
/* 1 Jan 2027: the newest mail now answers ITS OWN To/Cc only (no people from older mails) - see test-reply-all-one-mail */
ok("newest mail: only its own people (nobody from older mails)", s.cc === "" && s.to === "b@buyer.com", JSON.stringify(s));
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
