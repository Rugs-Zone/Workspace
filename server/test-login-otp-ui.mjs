/* 14 Dec 2026: daily WhatsApp code (__otp14) in the built app with a faked server: email-only sign-in, the code box on 423, wrong code, start-up waits. */
import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PW = process.env.PW_DIR || ["/opt/node22/lib/node_modules/playwright", path.join(ROOT, "node_modules/playwright"), "playwright"].find(p => { try { require.resolve(p); return true; } catch { return false; } });
const { chromium } = require(PW);
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => fs.existsSync(p));
const out = []; const ok = (n, c, w) => out.push((c ? "PASS " : "FAIL ") + n + (c ? "" : " :: " + w));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const errs = []; page.on("pageerror", e => errs.push(String(e)));
const calls = []; let locked = true;
await page.route(/^https?:\/\//, async (route) => {
  let b = {}; try { b = JSON.parse(route.request().postData() || "{}"); } catch {}
  calls.push(b);
  const J = (st, o) => route.fulfill({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
  if (b.action === "otpStart") return J(200, { ok: true, last4: "1234" });
  if (b.action === "otpLogin") return b.code === "246810" ? J(200, { token: "NEWTOKEN", me: { name: "Jatin" } }) : J(400, { ok: false, error: "Wrong code. Check the latest WhatsApp message from Rugs Zone." });
  if (b.action === "otpSend") return J(200, { ok: true, last4: "1234" });
  if (b.action === "otpVerify") { if (b.code === "135790") { locked = false; return J(200, { ok: true }); } return J(400, { ok: false, error: "Wrong code. Check the latest WhatsApp message from Rugs Zone." }); }
  if (b.action === "login") return J(200, { token: "PWTOKEN", me: { name: "Jatin" } });
  if (locked && b.token) return J(423, { otp: true, last4: "1234", error: "Enter today's sign-in code from WhatsApp" });
  return J(200, { ok: true, action: b.action });
});
await page.goto("file:///" + path.join(ROOT, "mail-app.html").replace(/\\/g, "/").replace(/^\//, ""), { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1500);
await page.evaluate(() => { TOKEN = ""; window.__rzAuthOk = false; enterApp = async (r) => { window.__entered = r; }; showLogin(""); });
ok("login screen tells about email-only sign-in", /No password\? Type only your email/.test(await page.evaluate(() => document.getElementById("login").innerText)), "note missing");
await page.fill("#lgE", "jatin"); await page.click("#lgGo"); await page.waitForTimeout(300);
ok("empty password asks WhatsApp for a code", calls.some(c => c.action === "otpStart" && c.login === "jatin@rugscreation.com"), JSON.stringify(calls.slice(-2)));
ok("code field shown with last 4 digits", await page.evaluate(() => !document.getElementById("lgCf").hidden && /ending 1234/.test(document.getElementById("lgErr").innerText)), "no field");
ok("button says Sign in with code", (await page.innerText("#lgGo")) === "Sign in with code", await page.innerText("#lgGo"));
await page.fill("#lgC", "111111"); await page.click("#lgGo"); await page.waitForTimeout(300);
ok("wrong code shows the message, stays on screen", /Wrong code/.test(await page.innerText("#lgErr")) && !(await page.evaluate(() => window.__entered)), "no msg");
await page.fill("#lgC", "246810"); await page.press("#lgC", "Enter"); await page.waitForTimeout(400);
ok("right code signs in (token saved, app entered)", await page.evaluate(() => TOKEN === "NEWTOKEN" && localStorage.getItem("rugs-token") === "NEWTOKEN" && !!window.__entered), "not in");
/* password sign-in still works */
await page.evaluate(() => { TOKEN = ""; window.__entered = null; showLogin(""); });
await page.fill("#lgE", "jatin"); await page.fill("#lgP", "secret"); await page.click("#lgGo"); await page.waitForTimeout(300);
ok("password sign-in unchanged", await page.evaluate(() => TOKEN === "PWTOKEN" && !!window.__entered) && calls.some(c => c.action === "login" && c.password === "secret"), "pw broke");
/* 9 PM lock: a call gets 423 */
await page.evaluate(() => { TOKEN = "OLD"; window.__rzAuthOk = true; document.getElementById("login").hidden = true; });
const e1 = await page.evaluate(() => api("list", {}).then(() => "no error", e => e.message));
await page.waitForTimeout(300);
ok("locked call stops quietly (no sign-out)", /Waiting for today/.test(e1) && await page.evaluate(() => TOKEN === "OLD" && localStorage.getItem("rugs-token") !== null), e1);
ok("code box opens and code is sent", await page.evaluate(() => !!document.getElementById("otpBox")) && calls.some(c => c.action === "otpSend" && c.token === "OLD"), "no box");
ok("code box names the WhatsApp number ending", /ending 1234/.test(await page.innerText("#otpBox")), "no last4");
await page.evaluate(() => { api("thread", {}).catch(() => {}); api("list", {}).catch(() => {}); }); await page.waitForTimeout(300);
ok("only one code box however many calls", await page.evaluate(() => document.querySelectorAll("#otpBox").length) === 1, "many");
const bootP = page.evaluate(() => api("boot", {}).then(r => r.action, e => "ERR " + e.message));
await page.waitForTimeout(300);
await page.fill("#otpC", "999999"); await page.waitForTimeout(400);
ok("wrong code: box stays with message", /Wrong code/.test(await page.innerText("#otpE")) && await page.evaluate(() => !!document.getElementById("otpBox")), "no msg");
await page.fill("#otpC", "135790"); await page.waitForTimeout(500);
ok("6 digits typed -> unlocked, box closes", await page.evaluate(() => !document.getElementById("otpBox")), "still open");
ok("start-up call waited and then went through", (await bootP) === "boot", await bootP);
const e2 = await page.evaluate(() => api("list", {}).then(r => r.action, e => e.message));
ok("calls work again after the code", e2 === "list", e2);
ok("no page errors", errs.length === 0, errs.join(" | "));
await browser.close();
console.log(out.join("\n")); const f = out.filter(x => x.startsWith("FAIL")).length; console.log(f ? f + " FAILED" : "ALL PASS"); process.exit(f ? 1 : 0);
