/* test-birthdays-render.mjs - 30 Nov 2026
 *
 * "module is not showing" - this drives the REAL Workspace: it signs in with the built-in
 * Demo button (no password, nothing sent anywhere), opens the Modules page and looks for the
 * Birthdays tile in the grid that renderHome() actually draws, clicks it, and checks the
 * module loads in its iframe with the sign-in details.
 *
 * It runs against .tmp/index-demo.html, which is index.html with ONE line relaxed - the
 * admins-only gate also refuses demo mode (by design, like Messaging and Server), and demo
 * is the only way to render the grid without a live session. Everything else is the shipped
 * file, so the tile, the gate, the grid, the click, the view and the loader are all real.
 *
 * Make the copy, then run:
 *   node -e "...see server/test-birthdays-render.cmdline.txt..."
 *   node server/test-birthdays-render.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

/* build the test copy here, so the test can never be run against a stale one */
const SRC = path.join(__dirname, "..", "index.html");
const COPY = path.join(__dirname, "..", ".tmp", "index-demo.html");
{
  let s = fs.readFileSync(SRC, "utf8");
  const find = "    if (!d || state.demo) return false;";
  if (s.indexOf(find) < 0) throw new Error("the canSeeBirthdays gate was not found in index.html");
  s = s.replace(find, "    if (!d) return false;   /* TEST COPY ONLY */");
  fs.writeFileSync(COPY, s);
}
const PAGE = "file:///" + COPY.replace(/\\/g, "/");

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
const errs = [];
page.on("pageerror", e => errs.push(String(e.message || e)));
await page.goto(PAGE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);

/* ---------------------------------------------------- sign in as demo --- */
const hasDemo = await page.evaluate(() => !!document.getElementById("demoBtn"));
ck("the Demo button is there", hasDemo, true);
await page.click("#demoBtn");
await page.waitForTimeout(2500);

const who = await page.evaluate(() => {
  const n = document.querySelector("#meName, .me-name, [data-me-name]");
  return (n && n.textContent.trim()) || document.body.className;
});
console.log("     signed in as: " + who);

/* ------------------------------------------- the tile is in the grid --- */
const goModules = await page.evaluate(() => {
  const b = document.querySelector('[data-goto="modules"]');
  if (b) { b.click(); return true; }
  return false;
});
ck("the Modules page opens", goModules, true);
await page.waitForTimeout(1200);

const tile = await page.evaluate(() => {
  const all = [...document.querySelectorAll('#view-modules button, #view-modules a, #view-modules [data-goto]')];
  const hit = all.find(e => /Birthdays/i.test(e.textContent || ""));
  return {
    found: !!hit,
    text: hit ? (hit.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60) : "",
    goto: hit ? (hit.getAttribute("data-goto") || hit.dataset.goto || "") : "",
    visible: hit ? !!(hit.offsetWidth || hit.offsetHeight) : false,
    total: all.length
  };
});
ck("the Birthdays tile is in the Modules grid", tile.found, true);
ck("it is really visible (not in a hidden group)", tile.visible, true);
ck("it goes to the birthdays view", tile.goto, "birthdays");
console.log("     tile reads: " + tile.text + "   (of " + tile.total + " tiles)");

/* ------------------------------------------------- clicking it opens --- */
await page.evaluate(() => {
  const all = [...document.querySelectorAll('#view-modules button, #view-modules a, #view-modules [data-goto]')];
  const hit = all.find(e => /Birthdays/i.test(e.textContent || ""));
  hit.click();
});
await page.waitForTimeout(3500);

const opened = await page.evaluate(() => {
  const v = document.getElementById("view-birthdays");
  const f = document.getElementById("birthdaysFrame");
  const sso = f && f.contentWindow ? f.contentWindow.__RC_SSO__ : null;
  const d = f ? f.contentDocument : null;
  return {
    viewShown: !!v && !v.classList.contains("hidden"),
    focus: document.body.classList.contains("embed-focus"),
    hasSrcdoc: !!(f && f.srcdoc && f.srcdoc.length > 1000),
    ssoKeys: sso ? Object.keys(sso).sort() : [],
    name: sso ? sso.name : "",
    isAdmin: sso ? sso.isAdmin : null,
    frameText: d && d.body ? (d.body.innerText || d.body.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) : ""
  };
});
ck("the Birthdays view is shown", opened.viewShown, true);
ck("it takes the full screen like the other modules", opened.focus, true);
ck("the module was put into the iframe", opened.hasSrcdoc, true);
ck("the sign-in details are exactly the four asked for", opened.ssoKeys, ["anonKey", "isAdmin", "name", "sessionToken"]);
ck("the name is passed", opened.name, "Demo Admin");
ck("the admin flag is passed", opened.isAdmin, true);
ck("the module's own screen is drawn", /Birthdays/i.test(opened.frameText), true);
console.log("     frame shows: " + opened.frameText);

/* ----------------------------------------------- and it is admin-only --- */
/* back to the shipped rule: the real file refuses demo as well, so the gate is
   checked here on the shipped text rather than in this relaxed copy. */
const shipped = fs.readFileSync(SRC, "utf8");
ck("the shipped gate is is_admin or role admin / super_admin", /return !!d\.is_admin \|\| r === "admin" \|\| r === "super_admin";/.test(shipped), true);
ck("the shipped gate also refuses demo mode", shipped.indexOf("if (!d || state.demo) return false;") >= 0, true);

ck("no page errors", errs.filter(e => !/Failed to fetch|NetworkError|supabase|Load failed/i.test(e)).join(" | "), "");
if (errs.length) console.log("     (ignored offline errors: " + errs.length + ")");

await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
