/* patch-sampling-module.js - 2 Dec 2026
 * Adds the "Sampling Numbers" module (modules/sampling-numbers.html, key "samplingno") to index.html
 * the way modules/README.md describes: base64 in SAMPLINGNO_HTML_B64 + tile + iframe view + loader.
 * WHO: admins, plus anyone ticked for "samplingno" in Manage Visibility (the same rule the Supabase
 * function sampling-api enforces). Re-running refreshes the blob and changes nothing else.
 * Run:  node server/patch-sampling-module.js   (do NOT run build.bat) */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), F = path.join(ROOT, "index.html");
const SRC = path.join(ROOT, "modules", "sampling-numbers.html");
let s = fs.readFileSync(F, "utf8"); const before = s;
const b64 = fs.readFileSync(SRC).toString("base64");
let did = 0, skipped = 0;
function one(mark, find, rep, why) {
  if (s.indexOf(mark) >= 0) { skipped++; console.log("  already there: " + why); return; }
  const i = s.indexOf(find);
  if (i < 0) throw new Error("could not find the place for: " + why);
  if (s.indexOf(find, i + find.length) >= 0) throw new Error("found more than once: " + why);
  s = s.slice(0, i) + rep + s.slice(i + find.length); did++; console.log("  " + why);
}
/* 1. blob */
const LINE = '<script>var SAMPLINGNO_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var SAMPLINGNO_HTML_B64") >= 0) {
  const a = s.indexOf('<script>var SAMPLINGNO_HTML_B64 = "'), e = s.indexOf("</script>", a) + 9;
  if (s.slice(a, e) === LINE) { skipped++; console.log("  already there: blob unchanged"); }
  else { s = s.slice(0, a) + LINE + s.slice(e); did++; console.log("  blob refreshed"); }
} else {
  const m = [...s.matchAll(/<script>var [A-Z_]+_HTML_B64 = "[^"]*";<\/script>/g)];
  if (!m.length) throw new Error("no *_HTML_B64 line found");
  const last = m[m.length - 1], at = last.index + last[0].length;
  s = s.slice(0, at) + "\n" + LINE + s.slice(at); did++; console.log("  blob added (" + b64.length + " chars)");
}
/* 2. view */
one('id="view-samplingno"',
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  '    <!-- 2 Dec 2026: Sampling Numbers (modules/sampling-numbers.html) -->\n' +
  '    <div id="view-samplingno" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="samplingnoLoading"><span class="spinner"></span><span>Loading Sampling Numbers…</span></div>\n' +
  '        <iframe id="samplingnoFrame" title="Sampling Numbers" allow="clipboard-write"></iframe>\n' +
  '      </div>\n    </div>\n\n' +
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  "the Sampling Numbers view");
/* 3. tile */
one('goto: "samplingno"',
  '    { key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },',
  '    { key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },\n' +
  '    { key: "samplingno", icon: "🏷️", name: "Sampling Numbers", status: "live", goto: "samplingno", category: "work" },',
  "the tile in MODULE_DEFS");
/* 4. who may open it */
one("function canSeeSamplingNo",
  "  function myWsRole() { return wsRole(state.doer); }",
  "  function myWsRole() { return wsRole(state.doer); }\n" +
  "  // 2 Dec 2026: Sampling Numbers - by exact doc_id: Mohd. Sartaj (takes numbers), Prince Photographer and\n" +
  "  // Montu Rajput (photo folders), Priyanshu Tomar and Rajesh Kumar (showroom) as admins. The Supabase function\n" +
  "  // sampling-api enforces the same people through the table sampling_roles - change both together.\n" +
  "  var SAMPLING_IDS = [\"EMPCEUO44\", \"EMPZ6VDDA\", \"EMPFX4RM4\", \"priyanshu_tomar_marketing\", \"rajesh_kumar_showroom\"];\n" +
  "  function canSeeSamplingNo() {\n" +
  "    var d = state.doer;\n" +
  "    if (!d || state.demo) return false;\n" +
  "    return SAMPLING_IDS.indexOf(String(d.doc_id)) !== -1;\n" +
  "  }",
  "canSeeSamplingNo()");
/* 5. loader */
one("function loadSamplingNoFrame",
  "  var dailysalesFrameLoaded = false;",
  "  var dailysalesFrameLoaded = false;\n" +
  "  // 2 Dec 2026: Sampling Numbers - rcNewEmbed passes window.__RC_SSO__ (sessionToken, anonKey, supabaseUrl).\n" +
  "  var samplingnoFrameLoaded = false;\n" +
  "  function loadSamplingNoFrame() { if (samplingnoFrameLoaded || !canSeeSamplingNo()) return; samplingnoFrameLoaded = rcNewEmbed(\"samplingnoFrame\", \"samplingnoLoading\", \"Sampling Numbers\", typeof SAMPLINGNO_HTML_B64 !== \"undefined\" && SAMPLINGNO_HTML_B64); }",
  "loadSamplingNoFrame()");
/* 6. refresh */
one("samplingno: function ()",
  "    dailysales: function () { dailysalesFrameLoaded = false; loadDailySalesFrame(); },",
  "    dailysales: function () { dailysalesFrameLoaded = false; loadDailySalesFrame(); },\n    samplingno: function () { samplingnoFrameLoaded = false; loadSamplingNoFrame(); },",
  "Refresh reloads the frame");
/* 7. ALL_VIEWS */
one('"dailysales", "samplingno"', '"dailysales", "fxrates"', '"dailysales", "samplingno", "fxrates"', "ALL_VIEWS");
/* 8. open view loads frame */
one('if (view === "samplingno") loadSamplingNoFrame();',
  '    if (view === "dailysales") loadDailySalesFrame();',
  '    if (view === "dailysales") loadDailySalesFrame();\n    if (view === "samplingno") loadSamplingNoFrame();',
  "goToView loads the frame");
/* 9. full-screen embed look */
one('view === "samplingno" ||', 'view === "dailysales" || view === "birthdays" ||', 'view === "samplingno" || view === "dailysales" || view === "birthdays" ||', "full-screen embed look");
/* 10. access check when a view is opened */
one('if (view === "samplingno" && !canSeeSamplingNo())',
  '    if (view === "fxrates" && !canSeeFxRates()) {',
  '    if (view === "samplingno" && !canSeeSamplingNo()) { toast("Sampling Numbers isn\'t switched on for you. Ask your admin (Manage Visibility)."); return; }\n    if (view === "fxrates" && !canSeeFxRates()) {',
  "access check");
/* 11. tile in the grid */
one("snDef = allModuleDefs.find",
  '      // 30 Nov 2026: Daily Sales - Vinay and Gaurav only (canSeeDailySales, by doc_id).',
  '      // 2 Dec 2026: Sampling Numbers - admins + people ticked in Manage Visibility.\n' +
  '      modules = modules.filter(function (m) { return m.key !== "samplingno"; });\n' +
  '      if (canSeeSamplingNo()) { var snDef = allModuleDefs.find(function (m) { return m.key === "samplingno"; }); if (snDef) modules.push(snDef); }\n' +
  '      // 30 Nov 2026: Daily Sales - Vinay and Gaurav only (canSeeDailySales, by doc_id).',
  "the tile in the grid");
if (s === before) { console.log("\nnothing to do"); process.exit(0); }
fs.writeFileSync(F, s);
console.log("\n" + did + " edit(s), " + skipped + " already there. index.html written (" + s.length + " chars).");
