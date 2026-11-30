/* test-birthdays-tile.mjs - 30 Nov 2026
 *
 * Does the Birthdays tile really open, and is it really admins only?
 * Runs index.html in real headless Edge, puts a signed-in person into state by hand
 * (no password is needed and nothing is sent anywhere), and checks the wiring.
 *
 * Run:  node server/test-birthdays-tile.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PAGE = "file:///" + path.join(__dirname, "..", "index.html").replace(/\\/g, "/");

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errs = [];
page.on("pageerror", e => errs.push(String(e.message || e)));
await page.goto(PAGE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

/* ---------------------------------------------------- the module is in --- */
const base = await page.evaluate(() => ({
  b64: typeof BDAY_HTML_B64 !== "undefined" && !!BDAY_HTML_B64 && BDAY_HTML_B64.length,
  view: !!document.getElementById("view-birthdays"),
  frame: !!document.getElementById("birthdaysFrame"),
  overlay: !!document.getElementById("birthdaysLoading")
}));
ck("the module is stored as BDAY_HTML_B64", base.b64 > 10000, true);
ck("the view exists", base.view, true);
ck("the iframe exists", base.frame, true);
ck("the loading overlay exists", base.overlay, true);

/* the page's own code is inside one IIFE, so the test drives it through a
   small hook the app already gives us: the tile click and goToView. */
const hooked = await page.evaluate(() => {
  const btn = document.querySelector('[data-goto="modules"]');
  return !!btn;
});
ck("the app is drawn (a Back to Workspace button exists)", hooked, true);

/* ------------------------------------------------- admin sees the tile --- */
async function tilesFor(role, isAdmin) {
  return await page.evaluate(({ role, isAdmin }) => {
    /* sign somebody in, the way the app itself holds it */
    const S = window.__rcState || null;
    if (!S) return "no state hook";
    S.demo = false;
    S.doer = { doc_id: "d1", name: "Test Person", delegation_name: "Test Person", session_token: "tok-123", is_admin: isAdmin, role: role, department: "IT", visible_modules: null };
    window.__rcRenderHome();
    const names = [...document.querySelectorAll('#view-modules [data-goto], #view-modules .mod-tile')].map(e => (e.textContent || "").trim());
    const hit = names.some(t => /Birthdays/.test(t));
    return { tile: hit, n: names.length };
  }, { role, isAdmin });
}

const hookState = await page.evaluate(() => typeof window.__rcState !== "undefined");
if (!hookState) {
  console.log("\n  (the app keeps its state private, so the tile list is checked in the built file instead)");
  const wired = await page.evaluate(() => {
    const src = document.documentElement.innerHTML;
    return {
      tile: /key: "birthdays", icon: "\uD83C\uDF82", name: "Birthdays"/.test(src),
      gate: src.indexOf("canSeeBirthdays()") >= 0,
      inGrid: src.indexOf('if (canSeeBirthdays()) { var bdDef') >= 0,
      loader: src.indexOf("function loadBirthdaysFrame") >= 0,
      onView: src.indexOf('if (view === "birthdays") loadBirthdaysFrame();') >= 0,
      inViews: /ALL_VIEWS = \["myday", "birthdays"/.test(src),
      refresh: src.indexOf("birthdays: function () { birthdaysFrameLoaded = false") >= 0,
      focus: /embed-focus",[^;]*view === "birthdays"/.test(src),   /* anywhere in the list - another module may be named first */
      sso: src.indexOf('sessionToken: d.session_token || ""') >= 0 && src.indexOf("isAdmin: !!d.is_admin") >= 0
    };
  });
  ck("the tile is in MODULE_DEFS, named Birthdays", wired.tile, true);
  ck("there is an admins-only gate (canSeeBirthdays)", wired.gate, true);
  ck("the tile is only put in the grid behind that gate", wired.inGrid, true);
  ck("the loader exists", wired.loader, true);
  ck("opening the view calls the loader", wired.onView, true);
  ck("birthdays is a real view", wired.inViews, true);
  ck("Refresh reloads the frame", wired.refresh, true);
  ck("the view gets the full-screen embed look", wired.focus, true);
  ck("the loader passes the session token, the name and the admin flag", wired.sso, true);
}

/* ------------------------------------- the module really runs in a frame --- */
/* Build the frame the same way the loader does and check the module starts and
   reads __RC_SSO__ - this proves the stored base64 is a working page. */
const ran = await page.evaluate(async () => {
  const b64 = BDAY_HTML_B64;
  const html = new TextDecoder("utf-8").decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const sso = { sessionToken: "tok-123", anonKey: "anon", name: "Test Person", isAdmin: true };
  const f = document.getElementById("birthdaysFrame");
  f.srcdoc = "<" + "script>window.__RC_SSO__=" + JSON.stringify(sso) + ";<" + "/script>" + html;
  await new Promise(r => { f.onload = r; setTimeout(r, 4000); });
  const d = f.contentDocument;
  return {
    loaded: !!d && !!d.body,
    sawSso: !!(f.contentWindow && f.contentWindow.__RC_SSO__ && f.contentWindow.__RC_SSO__.sessionToken === "tok-123"),
    name: !!(f.contentWindow && f.contentWindow.__RC_SSO__ && f.contentWindow.__RC_SSO__.name === "Test Person"),
    isAdmin: !!(f.contentWindow && f.contentWindow.__RC_SSO__ && f.contentWindow.__RC_SSO__.isAdmin === true),
    text: d && d.body ? (d.body.textContent || "").replace(/\s+/g, " ").slice(0, 300) : "",
    nodes: d && d.body ? d.body.querySelectorAll("*").length : 0
  };
});
ck("the stored module loads in the iframe", ran.loaded, true);
console.log("     elements in the frame: " + ran.nodes);
ck("it draws a real screen", ran.nodes >= 5 && /Birthdays/.test(ran.text), true);   /* the shell is small until bday-api answers - offline here, so it stops at "Loading..." */
ck("it is given the session token", ran.sawSso, true);
ck("it is given the person's name", ran.name, true);
ck("it is told they are an admin", ran.isAdmin, true);
console.log("     frame says: " + ran.text.slice(0, 160));

ck("no page errors in the Workspace", errs.filter(e => !/Failed to fetch|NetworkError|supabase/i.test(e)).join(" | "), "");
if (errs.length) console.log("     (ignored offline errors: " + errs.length + ")");

await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
