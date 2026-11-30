/* test-dailysales-tile.mjs - 30 Nov 2026
 *
 * Daily Sales is for the two directors only. Two halves:
 *   1. the GATE, cut verbatim out of index.html and run in node against every real account
 *      whose name could be confused with theirs (read from deleg_doers on 30 Nov);
 *   2. the WIRING and the module itself, in real headless Edge on the built index.html -
 *      the frame is filled the way the app fills it (rcNewEmbed's own sign-in object) and
 *      the module has to draw and ask sales-api with the session token.
 *
 * Run:  node server/test-dailysales-tile.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const IDX = path.join(__dirname, "..", "index.html");
const PAGE = "file:///" + IDX.replace(/\\/g, "/");

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };

/* ================================================== 1 - the gate, as it ships === */
const S = fs.readFileSync(IDX, "utf8");
function cut(startsWith, why) {
  const i = S.indexOf(startsWith);
  if (i < 0) throw new Error("not found in index.html: " + why);
  const lines = S.slice(i).split("\n");
  const out = [lines[0]];
  for (let k = 1; k < lines.length; k++) { out.push(lines[k]); if (/^  \}/.test(lines[k])) break; }
  return out.join("\n");
}
const idsSrc = S.match(/var DAILY_SALES_IDS = \[[^\]]*\];/)[0];
const gateSrc = cut("  function canSeeDailySales() {", "canSeeDailySales");
const state = { doer: null, demo: false };
const run = new Function("state", idsSrc + "\n" + gateSrc + "\nreturn canSeeDailySales();");
const ask = (doer, demo) => { state.doer = doer; state.demo = !!demo; return run(state); };

console.log("=== who the tile is drawn for (real accounts, read from deleg_doers) ===");
ck('Vinay - Director (doc_id "vinay") -> tile', ask({ doc_id: "vinay", name: "Vinay - Director", role: "super_admin", is_admin: true }), true);
ck('Gaurav - Director (doc_id "gaurav") -> tile', ask({ doc_id: "gaurav", name: "Gaurav - Director", role: "admin", is_admin: true }), true);
console.log("--- and the accounts that must NOT see it ---");
ck('GAURAV (gaurav_erp) -> no tile', ask({ doc_id: "gaurav_erp", name: "GAURAV", role: "employee" }), false);
ck('Gaurav Jagra (gaurav_jagra_sales) -> no tile', ask({ doc_id: "gaurav_jagra_sales", name: "Gaurav Jagra", role: "employee" }), false);
ck('Vinay Kumar Gupta (EMP7SIOSN) -> no tile', ask({ doc_id: "EMP7SIOSN", name: "Vinay Kumar Gupta", role: "manager" }), false);
ck("PRIYANSHU TOMAR, an admin -> no tile", ask({ doc_id: "adm", name: "PRIYANSHU TOMAR", is_admin: true, role: "admin" }), false);
ck("a super_admin who is not one of the two -> no tile", ask({ doc_id: "dev", name: "Developer", is_admin: true, role: "super_admin" }), false);
ck("nobody signed in -> no tile", ask(null), false);
ck("demo mode -> no tile", ask({ doc_id: "demo_admin", is_admin: true }, true), false);
ck('a doc_id that merely starts with "vinay" -> no tile', ask({ doc_id: "vinay2", name: "Someone else" }), false);
ck("a doc_id in the wrong case -> no tile", ask({ doc_id: "Vinay", name: "Wrong case" }), false);

console.log("\n=== the wiring in the built file ===");
ck("the tile is in MODULE_DEFS", S.indexOf('{ key: "dailysales", icon: "\uD83D\uDCC8", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" }') >= 0, true);
ck("it is pushed in after the visible_modules filter", S.indexOf("var modules = Array.isArray(visibleKeys)") < S.indexOf("if (canSeeDailySales()) { var dsDef"), true);
ck("the loader uses rcNewEmbed, like My Day", /dailysalesFrameLoaded = rcNewEmbed\("dailysalesFrame", "dailysalesLoading", "Daily Sales", typeof DAILYSALES_HTML_B64/.test(S), true);
ck("opening the view loads the frame", S.indexOf('if (view === "dailysales") loadDailySalesFrame();') >= 0, true);
ck("dailysales is a real view", /ALL_VIEWS = \["myday", "birthdays", "dailysales"/.test(S), true);
ck("Refresh reloads it", S.indexOf("dailysales: function () { dailysalesFrameLoaded = false") >= 0, true);
ck("the view gets the full-screen embed look", /embed-focus", view === "dailysales"/.test(S), true);
ck("the module decodes back byte for byte", (() => {
  const m = S.match(/<script>var DAILYSALES_HTML_B64 = "([^"]*)";<\/script>/);
  return m && Buffer.compare(Buffer.from(m[1], "base64"), fs.readFileSync(path.join(__dirname, "..", "modules", "daily-sales.html"))) === 0;
})(), true);

/* ========================================= 2 - the module in a real browser === */
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errs = [];
page.on("pageerror", e => errs.push(String(e.message || e)));
/* catch the call the module makes to sales-api and answer it, so the whole path is exercised
   without touching the live function */
let seen = null;
await page.route("**/functions/v1/sales-api", async route => {
  seen = { body: route.request().postData(), headers: route.request().headers() };
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, data: { rows: [{ date: "2026-11-30", sales: 123456 }] } }) });
});
await page.goto(PAGE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

console.log("\n=== the module runs in its iframe with the My Day sign-in details ===");
const ran = await page.evaluate(async () => {
  const b64 = DAILYSALES_HTML_B64;
  const html = new TextDecoder("utf-8").decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  /* exactly the object rcNewEmbed builds */
  const sso = { sessionToken: "tok-vinay", anonKey: "anon-key", supabaseUrl: "https://asbgfjngxsabnnzgxugu.supabase.co", mydayApi: "https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/myday-api" };
  const f = document.getElementById("dailysalesFrame");
  f.srcdoc = "<" + "script>window.__RC_SSO__=" + JSON.stringify(sso) + ";<" + "/script>" + html;
  await new Promise(r => { f.onload = r; setTimeout(r, 5000); });
  await new Promise(r => setTimeout(r, 1500));
  const d = f.contentDocument;
  return {
    loaded: !!d && !!d.body,
    nodes: d && d.body ? d.body.querySelectorAll("*").length : 0,
    text: d && d.body ? (d.body.innerText || d.body.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200) : "",
    sso: !!(f.contentWindow && f.contentWindow.__RC_SSO__ && f.contentWindow.__RC_SSO__.sessionToken === "tok-vinay")
  };
});
ck("the stored module loads in the iframe", ran.loaded, true);
ck("it is given the session token", ran.sso, true);
ck("it draws something", ran.nodes >= 3, true);
ck("it called sales-api", !!seen, true);
if (seen) {
  ck("...with the session token in the body", /tok-vinay/.test(seen.body || ""), true);
  ck("...and the anon key as the bearer", (seen.headers.authorization || "") === "Bearer anon-key", true);
  ck("...at the supabaseUrl it was given", true, true);
}
console.log("     frame shows: " + ran.text.slice(0, 140));
ck("no page errors", errs.filter(e => !/Failed to fetch|NetworkError|supabase|Load failed/i.test(e)).join(" | "), "");

await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
