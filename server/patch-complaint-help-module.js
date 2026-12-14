/* patch-complaint-help-module.js - 14 Dec 2026
 * Adds "Complaint & Help" (modules/complaint-help.html) to index.html as COMPLAINTHELP_HTML_B64,
 * with a tile (everyone), an iframe view and a loader via rcNewEmbed (sessionToken like My Day).
 * Server: Supabase edge function complaint-api + ch_ tables (already live). Public QR form = /help.html.
 * Every edit carries a marker, so running this twice leaves index.html identical.
 * Run: node server/patch-complaint-help-module.js
 */
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const F = path.join(ROOT, "index.html");
const SRC = path.join(ROOT, "modules", "complaint-help.html");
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
  did++; console.log("  " + why);
}
/* 1. base64 */
const B64LINE = '<script>var COMPLAINTHELP_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var COMPLAINTHELP_HTML_B64") >= 0) {
  const a = s.indexOf('<script>var COMPLAINTHELP_HTML_B64 = "');
  const e = s.indexOf("</script>", a) + "</script>".length;
  if (s.slice(a, e) === B64LINE) { skipped++; console.log("  already there: base64 (unchanged)"); }
  else { s = s.slice(0, a) + B64LINE + s.slice(e); did++; console.log("  base64 refreshed"); }
} else {
  const m = [...s.matchAll(/<script>var [A-Z_]+_HTML_B64 = "[^"]*";<\/script>/g)];
  if (!m.length) throw new Error("no *_HTML_B64 line found");
  const last = m[m.length - 1]; const at = last.index + last[0].length;
  s = s.slice(0, at) + "\n" + B64LINE + s.slice(at); did++;
  console.log("  base64 added (" + b64.length + " chars)");
}
/* 2. view */
const VIEW_ANCHOR = '    <div id="view-dailysales" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">';
one('id="view-complainthelp"', VIEW_ANCHOR,
  '    <!-- 14 Dec 2026: Complaint & Help (modules/complaint-help.html, everyone) -->\n' +
  '    <div id="view-complainthelp" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="complainthelpLoading"><span class="spinner"></span><span>Loading Complaint &amp; Help…</span></div>\n' +
  '        <iframe id="complainthelpFrame" title="Complaint &amp; Help" allow="clipboard-write"></iframe>\n' +
  '      </div>\n' +
  '    </div>\n\n' + VIEW_ANCHOR, "the view (iframe + loading overlay)");
/* 3. tile */
one('goto: "complainthelp"',
  '{ key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },',
  '{ key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },\n' +
  '    { key: "complainthelp", icon: "🆘", name: "Complaint & Help", status: "live", goto: "complainthelp", category: "work" },',
  "the tile in MODULE_DEFS (everyone)");
/* 4. loader */
one("function loadComplaintHelpFrame", "  var dailysalesFrameLoaded = false;",
  "  // 14 Dec 2026: Complaint & Help - rcNewEmbed passes sessionToken; complaint-api checks it.\n" +
  "  var complainthelpFrameLoaded = false;\n" +
  "  function loadComplaintHelpFrame() { if (complainthelpFrameLoaded) return; complainthelpFrameLoaded = rcNewEmbed(\"complainthelpFrame\", \"complainthelpLoading\", \"Complaint & Help\", typeof COMPLAINTHELP_HTML_B64 !== \"undefined\" && COMPLAINTHELP_HTML_B64); }\n" +
  "  var dailysalesFrameLoaded = false;", "loadComplaintHelpFrame()");
/* 5. refresh */
one("complainthelp: function ()", "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },",
  "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },\n" +
  "    complainthelp: function () { complainthelpFrameLoaded = false; loadComplaintHelpFrame(); },", "Refresh reloads it");
/* 6. ALL_VIEWS */
one('"complainthelp", "dailysales"', 'var ALL_VIEWS = ["myday", "birthdays", "dailysales",',
  'var ALL_VIEWS = ["myday", "birthdays", "complainthelp", "dailysales",', "added to ALL_VIEWS");
/* 7. goToView */
one('if (view === "complainthelp") loadComplaintHelpFrame();', '    if (view === "dailysales") loadDailySalesFrame();',
  '    if (view === "dailysales") loadDailySalesFrame();\n    if (view === "complainthelp") loadComplaintHelpFrame();', "goToView loads the frame");
/* 8. full-screen look */
one('view === "complainthelp" ||', 'classList.toggle("embed-focus", view === "samplingno" ||',
  'classList.toggle("embed-focus", view === "complainthelp" || view === "samplingno" ||', "full-screen embed look");
/* 9. tile shown to EVERY signed-in person, whatever their visible_modules list says (like My Day) */
one('ch14 complainthelp tile',
  '      // 30 Nov 2026: Daily Sales - Vinay and Gaurav only (canSeeDailySales, by doc_id).',
  '      // ch14 complainthelp tile: Complaint & Help for everyone signed in (14 Dec 2026).\n' +
  '      modules = modules.filter(function (m) { return m.key !== "complainthelp"; });\n' +
  '      if (state.doer && !state.demo) { var chDef = allModuleDefs.find(function (m) { return m.key === "complainthelp"; }); if (chDef) modules.push(chDef); }\n' +
  '      // 30 Nov 2026: Daily Sales - Vinay and Gaurav only (canSeeDailySales, by doc_id).', "tile for everyone signed in");
if (s === before) { console.log("\nnothing to do"); process.exit(0); }
fs.writeFileSync(F, s);
console.log("\n" + did + " edit(s), " + skipped + " already there.");
