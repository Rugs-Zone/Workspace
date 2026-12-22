/* Bug #35 test: a failed reply must not disappear just because a sent mail has the same words.
   Real browser on the built app (or MAIL_FILE=...), test mail only, nothing is sent. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url); const here = path.dirname(fileURLToPath(import.meta.url)); const ROOT = path.resolve(here, "..");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const list = fs.readFileSync(process.env.LIST_FILE || path.join(here, "local-server/rugs-mail-list.bundle.mjs"), "utf8");
ok("server: the mail list sends each mail's ID", /select\("mailbox,gmail_id,gmail_thread_id,direction,[^"]*rfc_message_id[^"]*"\)/.test(src), "not selected");
ok("server: older mail sends it too", /'rfc_message_id', m\.rfc_message_id/.test(list), "not sent");

const PW = process.env.PW_DIR || [path.join(ROOT, "node_modules/playwright"), path.join(ROOT, ".tmp/node_modules/playwright-core"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome"].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage(); const errs = []; page.on("pageerror", e => errs.push(String(e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) {} });
await page.goto("file://" + (process.env.MAIL_FILE || path.join(ROOT, "mail-app.html")), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
const after = (mid, gid2) => page.evaluate(([mid, gid2]) => {
  const at = Date.now(), body = "Please find the revised price list";
  const failed = { by: "jatin", at, body, failed: true, cid: "abcdefgh-1234" };
  if (gid2) failed.gid = gid2;
  S.threads = [{ id: "tp:1", box: "teampulse@rugscreation.com", dept: "tp", sub: "PO", hist: [], msgs: [{ gid: "g9", by: "jatin", at: at + 1000, body, mid }, failed] }];
  window.rzSentDupClean();
  return S.threads[0].msgs.map(m => m.failed ? "failed" : "sent").join(",");
}, [mid, gid2]);
let r = await after("<other@mail.gmail.com>");
ok("same words, different mail: the failed reply stays", r === "sent,failed", r);
r = await after("");
ok("no ID known: the failed reply stays", r === "sent,failed", r);
r = await after("<rm-c-abcdefgh-1234@rugscreation.com>");
ok("same message ID: it did go, only one copy is shown", r === "sent", r);
r = await after("", "g9");
ok("same Gmail mail twice: one copy, as before", r === "sent", r);
ok("app keeps the ID that the server sends", /mid:m\.rfc_message_id/.test(fs.readFileSync(process.env.MAIL_FILE || path.join(ROOT, "mail-app.html"), "utf8")), "not mapped");
ok("no page errors", errs.length === 0, errs[0]);
await browser.close(); console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
