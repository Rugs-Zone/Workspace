/* patch-faircosting-module.js - 16 Dec 2026
 * Adds "Fair Costing" (modules/fair-costing.html, key "faircosting") to index.html: base64 in FAIRCOSTING_HTML_B64,
 * tile, iframe view and loader (rcNewEmbed passes the sessionToken).
 * WHO: only people in the table fc_people. The module's own "People and access" screen changes that list; the server
 * (Supabase faircosting-api) enforces it. fcAccessCheck() asks the server after sign-in and shows the tile.
 * Re-running refreshes the blob and changes nothing else. Run: node server/patch-faircosting-module.js (do NOT run build.bat) */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), F = path.join(ROOT, "index.html");
let s = fs.readFileSync(F, "utf8"); const before = s;
const b64 = fs.readFileSync(path.join(ROOT, "modules", "fair-costing.html")).toString("base64");
let did = 0, skipped = 0;
function one(mark, find, rep, why) {
  if (s.indexOf(mark) >= 0) { skipped++; console.log("  already there: " + why); return; }
  const i = s.indexOf(find);
  if (i < 0) throw new Error("could not find the place for: " + why);
  if (s.indexOf(find, i + find.length) >= 0) throw new Error("found more than once: " + why);
  s = s.slice(0, i) + rep + s.slice(i + find.length); did++; console.log("  " + why);
}
const LINE = '<script>var FAIRCOSTING_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var FAIRCOSTING_HTML_B64") >= 0) {
  const a = s.indexOf('<script>var FAIRCOSTING_HTML_B64 = "'), e = s.indexOf("</script>", a) + 9;
  if (s.slice(a, e) === LINE) { skipped++; console.log("  already there: blob unchanged"); } else { s = s.slice(0, a) + LINE + s.slice(e); did++; console.log("  blob refreshed"); }
} else {
  const m = [...s.matchAll(/<script>var [A-Z_]+_HTML_B64 = "[^"]*";<\/script>/g)]; if (!m.length) throw new Error("no *_HTML_B64 line found");
  const at = m[m.length - 1].index + m[m.length - 1][0].length; s = s.slice(0, at) + "\n" + LINE + s.slice(at); did++; console.log("  blob added (" + b64.length + " chars)");
}
const VIEW = '    <div id="view-dailysales" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">';
one('id="view-faircosting"', VIEW,
  '    <!-- 16 Dec 2026: Fair Costing (modules/fair-costing.html, people in fc_people) -->\n' +
  '    <div id="view-faircosting" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="faircostingLoading"><span class="spinner"></span><span>Loading Fair Costing…</span></div>\n' +
  '        <iframe id="faircostingFrame" title="Fair Costing" allow="clipboard-write"></iframe>\n      </div>\n    </div>\n\n' + VIEW, "the view");
const TILE = '{ key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },';
one('goto: "faircosting"', TILE, TILE + '\n    { key: "faircosting", icon: "🧾", name: "Fair Costing", status: "live", goto: "faircosting", category: "work" },', "the tile");
one("function loadFairCostingFrame", "  var dailysalesFrameLoaded = false;",
  "  // 16 Dec 2026: Fair Costing - the tile follows the list inside the module (fc_people), asked from faircosting-api after sign-in.\n" +
  "  var faircostingFrameLoaded = false;\n" +
  "  function loadFairCostingFrame() { if (faircostingFrameLoaded || !state.fcAccess) return; faircostingFrameLoaded = rcNewEmbed(\"faircostingFrame\", \"faircostingLoading\", \"Fair Costing\", typeof FAIRCOSTING_HTML_B64 !== \"undefined\" && FAIRCOSTING_HTML_B64); }\n" +
  "  function fcAccessCheck() {\n    if (state.demo || !state.doer || !state.doer.session_token) return;\n" +
  "    fetch(SUPABASE_URL + \"/functions/v1/faircosting-api\", { method: \"POST\", headers: { \"Content-Type\": \"application/json\" }, body: JSON.stringify({ action: \"access\", session_token: state.doer.session_token }) })\n" +
  "      .then(function (r) { return r.json(); }).then(function (b) { var had = !!state.fcAccess; state.fcAccess = !!(b && b.allowed); if (had !== state.fcAccess && typeof renderHome === \"function\") renderHome(); }).catch(function () {});\n  }\n" +
  "  var dailysalesFrameLoaded = false;", "loader and access check");
if (s.indexOf('typeof fcAccessCheck === "function"') < 0) {
  const k = '      if (typeof omAccessCheck === "function") omAccessCheck();', n = s.split(k).length - 1; if (n !== 2) throw new Error("expected 2 sign-in places, found " + n);
  s = s.split(k).join(k + '\n      if (typeof fcAccessCheck === "function") fcAccessCheck();'); did++; console.log("  access check after sign-in (2 places)");
} else skipped++;
one("faircosting: function ()", "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },", "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },\n    faircosting: function () { faircostingFrameLoaded = false; loadFairCostingFrame(); },", "Refresh reloads it");
one('"faircosting", "dailysales"', '"campaigns", "dailysales",', '"campaigns", "faircosting", "dailysales",', "ALL_VIEWS");
one('if (view === "faircosting") loadFairCostingFrame();', '    if (view === "dailysales") loadDailySalesFrame();', '    if (view === "dailysales") loadDailySalesFrame();\n    if (view === "faircosting") loadFairCostingFrame();', "goToView loads the frame");
one('view === "faircosting" ||', 'classList.toggle("embed-focus", view === "campaigns" ||', 'classList.toggle("embed-focus", view === "faircosting" || view === "campaigns" ||', "full-screen look");
one('view === "faircosting" && !state.fcAccess', '    if (view === "fxrates" && !canSeeFxRates()) {', '    if (view === "faircosting" && !state.fcAccess) { toast("Fair Costing isn\'t switched on for you. Ask Priyanshu to add you."); return; }\n    if (view === "fxrates" && !canSeeFxRates()) {', "goToView gate");
const T2 = "      // cmpTile: Campaigns tile - admins + Manage Visibility (15 Dec 2026).\n";
one("fcTile", T2, '      // fcTile: Fair Costing tile - people in fc_people (16 Dec 2026).\n      modules = modules.filter(function (m) { return m.key !== "faircosting"; });\n      if (state.fcAccess) { var fcDef = allModuleDefs.find(function (m) { return m.key === "faircosting"; }); if (fcDef) modules.push(fcDef); }\n' + T2, "tile shown by access");
if (s === before) { console.log("\nnothing to do"); process.exit(0); }
fs.writeFileSync(F, s); console.log("\n" + did + " edit(s), " + skipped + " already there.");
