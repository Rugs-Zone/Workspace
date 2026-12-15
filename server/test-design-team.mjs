/* 15 Dec 2026: Team Designing as one shared mailbox (__designteam) in the built app with sample mail. */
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
    { id: "lk", name: "Lakshay Pal", login: "lakshayrugs@rugscreation.com", dept: "des", role: "Executive", active: true, perm: {} },
    { id: "aa", name: "Alpha Member", login: "a1@rugscreation.com", dept: "alpha", role: "Executive", active: true, perm: {} },
    { id: "ab", name: "Alpha Two", login: "a2@rugscreation.com", dept: "alpha", role: "Executive", active: true, perm: {} });
  DEPTS.length = 0; DEPTS.push({ id: "des", name: "Team Designing", box: "designer@", color: "#a0f" }, { id: "alpha", name: "Team Alpha", box: "teamalpha@", color: "#05f" });
  const td = { id: "d1", dept: "des", owner: "my", status: "open", folder: "inbox", from: "Buyer", email: "b@x.com", sub: "Design query", msgs: [{ from: "Buyer", email: "b@x.com", at: Date.now() - 6e5, body: "hi" }], hist: [{ t: "a", txt: "Assigned to Mayank Juneja by Jai Mala", at: Date.now() - 3e5 }] };
  const ta = { id: "a1", dept: "alpha", owner: "ab", status: "open", folder: "inbox", from: "Buyer", email: "c@y.com", sub: "Alpha query", msgs: [{ from: "Buyer", email: "c@y.com", at: Date.now() - 6e5, body: "hi" }], hist: [] };
  const o = {};
  ME = "lk"; o.desSeesColleague = seeMine(td); o.desSent = sentSeen(td); o.favNoNeeds = !window.__desFav([["mine"], ["needs"]]).some(x => x[0] === "needs");
  ME = "aa"; o.alphaHidden = seeMine(ta); o.alphaFav = window.__desFav([["mine"], ["needs"]]).length; o.alphaNotDes = seeMine(td);
  ME = "jm"; try { S.threads.push(td); TOKEN = "t"; window.__rzAuthOk = true; document.getElementById("login").hidden = true; document.body.classList.remove("signedout"); app = "mail"; view = { type: "box", dept: "des", folder: "inbox" }; openId = "d1"; render(); renderRead(); const b = document.querySelector("#read .desasg"); o.banner = b ? b.textContent : "none read=" + !!document.getElementById("read") + " wrapped=" + /desasg/.test(String(renderRead)) + " t=" + !!S.threads.find(x => x.id === openId) + " isdes=" + (dept("des")||{}).box; } catch (e) { o.banner = "ERR " + e.message; }
  return o;
});
ok("reading pane shows who assigned it and when", /Assigned to Mayank Juneja by Jai Mala \u00b7 \d/.test(r.banner), r.banner);
ok("Team Designing member sees mail a colleague owns", r.desSeesColleague === true, JSON.stringify(r));
ok("Team Designing Sent shows team mail", r.desSent === true, JSON.stringify(r));
ok("no Needs owner for Team Designing", r.favNoNeeds === true, JSON.stringify(r));
ok("other teams unchanged: colleague's mail still private (R3)", r.alphaHidden === false, JSON.stringify(r));
ok("other teams keep Needs owner", r.alphaFav === 2, JSON.stringify(r));
ok("another team does not see designer@ mail", r.alphaNotDes !== true, JSON.stringify(r));
ok("no page errors", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(out.join("\n")); const f = out.filter(x => x.startsWith("FAIL")).length; console.log(f ? f + " FAILED" : "ALL PASS"); process.exit(f ? 1 : 0);
