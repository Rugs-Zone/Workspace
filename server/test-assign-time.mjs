/* 15 Dec 2026: __assigntime - Team Designing mail shows who assigned it and when; other teams and lists unchanged. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || ["/opt/node22/lib/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const out = []; const ok = (n, c, w) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + w));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.goto("file:///" + path.join(ROOT, "mail-app.html").replace(/\\/g, "/").replace(/^\//, ""), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1200);
const r = await page.evaluate(() => {
  PEOPLE.length = 0; PEOPLE.push({ id: "jm", name: "Jai Mala", login: "designer@rugscreation.com", dept: "des", role: "Manager", active: true, perm: {} },
    { id: "my", name: "Mayank Juneja", login: "mayankrugs@rugscreation.com", dept: "des", role: "Executive", active: true, perm: {} },
    { id: "aa", name: "Alpha Boss", login: "a1@rugscreation.com", dept: "alpha", role: "Manager", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "des", name: "Team Designing", box: "designer@", color: "#a0f" }, { id: "alpha", name: "Team Alpha", box: "teamalpha@", color: "#05f" });
  const mk = (id, d, h) => ({ id, dept: d, owner: "my", status: "open", folder: "inbox", from: "Buyer", email: "b@x.com", sub: "Q " + id, msgs: [{ from: "Buyer", email: "b@x.com", at: Date.now() - 6e5, body: "hi" }], hist: h });
  S.threads.push(mk("d1", "des", [{ t: "a", txt: "Assigned to Mayank Juneja by Jai Mala", at: Date.now() - 3e5 }]), mk("a1", "alpha", [{ t: "a", txt: "Assigned to X by Y", at: Date.now() }]));
  TOKEN = "t"; window.__rzAuthOk = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout"); app = "mail";
  const o = {};
  ME = "jm"; view = { type: "box", dept: "des", folder: "inbox" }; openId = "d1"; render(); renderRead();
  o.des = (document.querySelector("#read .asgtime") || {}).textContent || "none"; renderRead(); o.once = document.querySelectorAll("#read .asgtime").length;
  ME = "aa"; view = { type: "box", dept: "alpha", folder: "inbox" }; openId = "a1"; render(); renderRead();
  o.alpha = document.querySelectorAll("#read .asgtime").length;
  return o;
});
ok("designer@ mail shows who assigned it and when", /^Assigned to Mayank Juneja by Jai Mala \u00b7 \d/.test(r.des), r.des);
ok("shown once after a redraw", r.once === 1, r.once);
ok("other teams unchanged", r.alpha === 0, r.alpha);
ok("no page errors", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(out.join("\n")); const f = out.filter(x => x.startsWith("FAIL")).length; console.log(f ? f + " FAILED" : "ALL PASS"); process.exit(f ? 1 : 0);
