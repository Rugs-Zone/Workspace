/* patch-dailysales-module.js - 30 Nov 2026
 *
 * Adds the "Daily Sales" module (modules/daily-sales.html) to index.html the way
 * modules/README.md describes: the file is stored as base64 in DAILYSALES_HTML_B64, plus a
 * tile, an iframe view and a loader.
 *
 * WHO MAY OPEN IT: only the two directors, by doc_id - "vinay" and "gaurav" (canSeeDailySales).
 * The tile is hidden from everybody else, and the frame is not even built for them. The real
 * guard is the Supabase function sales-api, which checks the session token and allows only
 * those two; this is the screen half of the same rule. Note there are near-miss accounts in
 * deleg_doers ("gaurav_erp", "gaurav_jagra_sales", "EMP7SIOSN" = Vinay Kumar Gupta), so the
 * test is an EXACT doc_id match, never a name or a "starts with".
 *
 * SIGN-IN: passed by the app's own rcNewEmbed, exactly like My Day - window.__RC_SSO__ with
 * sessionToken, anonKey and supabaseUrl, which is what this module reads.
 *
 * Every edit carries a marker, so running this twice leaves index.html identical.
 *
 * Run:  node server/patch-dailysales-module.js
 * (do NOT run build.bat - it rebuilds index.html from old module copies)
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const F = path.join(ROOT, "index.html");
const SRC = path.join(ROOT, "modules", "daily-sales.html");

let s = fs.readFileSync(F, "utf8");
const before = s;
const b64 = fs.readFileSync(SRC).toString("base64");

let did = 0, skipped = 0;
function one(mark, find, rep, why) {
  if (s.indexOf(mark) >= 0) { skipped++; console.log("  already there: " + why); return; }
  const i = s.indexOf(find);
  if (i < 0) throw new Error("could not find the place for: " + why);
  if (s.indexOf(find, i + find.length) >= 0) throw new Error("found more than once: " + why);
  s = s.slice(0, i) + rep + s.slice(i + find.length);
  did++;
  console.log("  " + why);
}

/* ---- 1. the module itself, as base64, next to the other modules ---- */
const B64LINE = '<script>var DAILYSALES_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var DAILYSALES_HTML_B64") >= 0) {
  const a = s.indexOf('<script>var DAILYSALES_HTML_B64 = "');
  const e = s.indexOf("</script>", a) + "</script>".length;
  if (s.slice(a, e) === B64LINE) { skipped++; console.log("  already there: the module base64 (unchanged)"); }
  else { s = s.slice(0, a) + B64LINE + s.slice(e); did++; console.log("  the module base64 was refreshed from modules/daily-sales.html"); }
} else {
  const m = [...s.matchAll(/<script>var [A-Z_]+_HTML_B64 = "[^"]*";<\/script>/g)];
  if (!m.length) throw new Error("no existing *_HTML_B64 line found in index.html");
  const last = m[m.length - 1];
  const at = last.index + last[0].length;
  s = s.slice(0, at) + "\n" + B64LINE + s.slice(at);
  did++;
  console.log("  the module base64 was added as DAILYSALES_HTML_B64 (" + b64.length + " chars)");
}

/* ---- 2. the view (back button + loading overlay + iframe) ---- */
one(
  'id="view-dailysales"',
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  '    <!-- 30 Nov 2026: Daily Sales (modules/daily-sales.html, Vinay and Gaurav only) -->\n' +
  '    <div id="view-dailysales" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="dailysalesLoading"><span class="spinner"></span><span>Loading Daily Sales…</span></div>\n' +
  '        <iframe id="dailysalesFrame" title="Daily Sales" allow="clipboard-write"></iframe>\n' +
  '      </div>\n' +
  '    </div>\n\n' +
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  "the Daily Sales view (iframe + loading overlay)"
);

/* ---- 3. the tile ---- */
one(
  'goto: "dailysales"',
  '    { key: "birthdays", icon: "🎂", name: "Birthdays", status: "live", goto: "birthdays", category: "people" },',
  '    { key: "birthdays", icon: "🎂", name: "Birthdays", status: "live", goto: "birthdays", category: "people" },\n' +
  '    { key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },',
  "the Daily Sales tile in MODULE_DEFS"
);

/* ---- 4. who may see it: the two directors, by exact doc_id ---- */
one(
  "function canSeeDailySales",
  "  function myWsRole() { return wsRole(state.doer); }",
  "  function myWsRole() { return wsRole(state.doer); }\n" +
  "  // 30 Nov 2026: Daily Sales is for the two directors only, by doc_id. Exact match - there are\n" +
  "  // other accounts called Gaurav (gaurav_erp, gaurav_jagra_sales) and Vinay (EMP7SIOSN) who\n" +
  "  // must not see it. The Supabase function sales-api enforces the same two ids on the server.\n" +
  "  var DAILY_SALES_IDS = [\"vinay\", \"gaurav\"];\n" +
  "  function canSeeDailySales() {\n" +
  "    var d = state.doer;\n" +
  "    if (!d || state.demo) return false;\n" +
  "    return DAILY_SALES_IDS.indexOf(String(d.doc_id)) !== -1;\n" +
  "  }",
  "canSeeDailySales() next to the other role helpers"
);

/* ---- 5. the loader - rcNewEmbed, the same sign-in details My Day gets ---- */
one(
  "function loadDailySalesFrame",
  "  var mydayFrameLoaded = false, managementFrameLoaded = false, attcalendarFrameLoaded = false, messagingFrameLoaded = false;",
  "  var mydayFrameLoaded = false, managementFrameLoaded = false, attcalendarFrameLoaded = false, messagingFrameLoaded = false;\n" +
  "  // 30 Nov 2026: Daily Sales - rcNewEmbed gives it window.__RC_SSO__ with sessionToken,\n" +
  "  // anonKey and supabaseUrl, which is all this module reads.\n" +
  "  var dailysalesFrameLoaded = false;\n" +
  "  function loadDailySalesFrame() { if (dailysalesFrameLoaded || !canSeeDailySales()) return; dailysalesFrameLoaded = rcNewEmbed(\"dailysalesFrame\", \"dailysalesLoading\", \"Daily Sales\", typeof DAILYSALES_HTML_B64 !== \"undefined\" && DAILYSALES_HTML_B64); }",
  "loadDailySalesFrame() using rcNewEmbed, like My Day"
);

/* ---- 6. Refresh on this page reloads the frame ---- */
one(
  "dailysales: function ()",
  "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },",
  "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },\n" +
  "    dailysales: function () { dailysalesFrameLoaded = false; loadDailySalesFrame(); },",
  "Refresh reloads the Daily Sales frame"
);

/* ---- 7. the view name is a real view ---- */
one(
  '"dailysales", "fxrates"',
  'var ALL_VIEWS = ["myday", "birthdays", "fxrates",',
  'var ALL_VIEWS = ["myday", "birthdays", "dailysales", "fxrates",',
  "dailysales added to ALL_VIEWS"
);

/* ---- 8. opening the view loads the frame ---- */
one(
  'if (view === "dailysales") loadDailySalesFrame();',
  '    if (view === "birthdays") loadBirthdaysFrame();',
  '    if (view === "birthdays") loadBirthdaysFrame();\n' +
  '    if (view === "dailysales") loadDailySalesFrame();',
  "goToView loads the Daily Sales frame"
);

/* ---- 9. full-screen embed look, like every other module ---- */
one(
  'view === "dailysales" ||',
  'document.body.classList.toggle("embed-focus", view === "birthdays" ||',
  'document.body.classList.toggle("embed-focus", view === "dailysales" || view === "birthdays" ||',
  "the Daily Sales view gets the full-screen embed look"
);

/* ---- 10. the tile itself, the two directors only ---- */
one(
  "dsDef = allModuleDefs.find",
  '      // 30 Nov 2026: Birthdays is for admins only (canSeeBirthdays - is_admin or role admin / super_admin).',
  '      // 30 Nov 2026: Daily Sales - Vinay and Gaurav only (canSeeDailySales, by doc_id).\n' +
  '      modules = modules.filter(function (m) { return m.key !== "dailysales"; });\n' +
  '      if (canSeeDailySales()) { var dsDef = allModuleDefs.find(function (m) { return m.key === "dailysales"; }); if (dsDef) modules.push(dsDef); }\n' +
  '      // 30 Nov 2026: Birthdays is for admins only (canSeeBirthdays - is_admin or role admin / super_admin).',
  "the Daily Sales tile is only put in the grid for those two"
);

if (s === before) { console.log("\nnothing to do - index.html already has the Daily Sales module"); process.exit(0); }
fs.writeFileSync(F, s);
console.log("\n" + did + " edit(s), " + skipped + " already there. index.html written (" + s.length + " chars).");
