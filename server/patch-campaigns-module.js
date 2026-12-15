/* patch-campaigns-module.js - 15 Dec 2026
 * Adds "Campaigns" (modules/campaigns.html, Zoho-Campaigns style bulk mail to buyers) to index.html as CAMPAIGNS_HTML_B64,
 * with a tile (admins + people ticked in Manage Visibility), an iframe view and a loader via rcNewEmbed (sessionToken).
 * Server: Supabase edge function campaign-api + cmp_ tables; sends through Gmail as marketing@. Public page = /unsubscribe.html.
 * Every edit carries a marker, so running this twice leaves index.html identical.
 * Run: node server/patch-campaigns-module.js
 */
const fs = require("fs");
const path = require("path");
const ROOT = process.env.RZ_ROOT || path.join(__dirname, "..");
const F = path.join(ROOT, "index.html");
const SRC = path.join(ROOT, "modules", "campaigns.html");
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
const B64LINE = '<script>var CAMPAIGNS_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var CAMPAIGNS_HTML_B64") >= 0) {
  const a = s.indexOf('<script>var CAMPAIGNS_HTML_B64 = "');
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
one('id="view-campaigns"', VIEW_ANCHOR,
  '    <!-- 15 Dec 2026: Campaigns (modules/campaigns.html, admins + Manage Visibility) -->\n' +
  '    <div id="view-campaigns" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="campaignsLoading"><span class="spinner"></span><span>Loading Campaigns…</span></div>\n' +
  '        <iframe id="campaignsFrame" title="Campaigns" allow="clipboard-write"></iframe>\n' +
  '      </div>\n' +
  '    </div>\n\n' + VIEW_ANCHOR, "the view (iframe + loading overlay)");
/* 3. tile */
one('goto: "campaigns"',
  '{ key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },',
  '{ key: "dailysales", icon: "📈", name: "Daily Sales", status: "live", goto: "dailysales", category: "work" },\n' +
  '    { key: "campaigns", icon: "📣", name: "Campaigns", status: "live", goto: "campaigns", category: "work" },',
  "the tile in MODULE_DEFS");
/* 4. loader */
one("function loadCampaignsFrame", "  var dailysalesFrameLoaded = false;",
  "  // 15 Dec 2026: Campaigns - rcNewEmbed passes sessionToken; campaign-api checks it (admin or Manage Visibility).\n" +
  "  var campaignsFrameLoaded = false;\n" +
  "  function loadCampaignsFrame() { if (campaignsFrameLoaded) return; campaignsFrameLoaded = rcNewEmbed(\"campaignsFrame\", \"campaignsLoading\", \"Campaigns\", typeof CAMPAIGNS_HTML_B64 !== \"undefined\" && CAMPAIGNS_HTML_B64); }\n" +
  "  var dailysalesFrameLoaded = false;", "loadCampaignsFrame()");
/* 5. refresh */
one("campaigns: function ()", "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },",
  "    myday: function () { mydayFrameLoaded = false; loadMydayFrame(); },\n" +
  "    campaigns: function () { campaignsFrameLoaded = false; loadCampaignsFrame(); },", "Refresh reloads it");
/* 6. ALL_VIEWS */
one('"campaigns", "dailysales"', 'var ALL_VIEWS = ["myday", "birthdays", "complainthelp", "dailysales",',
  'var ALL_VIEWS = ["myday", "birthdays", "complainthelp", "campaigns", "dailysales",', "added to ALL_VIEWS");
/* 7. goToView */
one('if (view === "campaigns") loadCampaignsFrame();', '    if (view === "dailysales") loadDailySalesFrame();',
  '    if (view === "dailysales") loadDailySalesFrame();\n    if (view === "campaigns") loadCampaignsFrame();', "goToView loads the frame");
/* 8. full-screen look */
one('view === "campaigns" ||', 'classList.toggle("embed-focus", view === "complainthelp" ||',
  'classList.toggle("embed-focus", view === "campaigns" || view === "complainthelp" ||', "full-screen embed look");
/* 9. access: admins + Manage Visibility (the same rule campaign-api enforces) */
one("function canSeeCampaigns", "  /* __fx:end */",
  "  /* 15 Dec 2026: Campaigns - admins always; everybody else when ticked in Manage Visibility (campaign-api checks the same). */\n" +
  "  function canSeeCampaigns() {\n    if (!state.doer) return false;\n    if (state.doer.is_admin) return true;\n    var vis = deskVisibleModules();\n    return Array.isArray(vis) && vis.indexOf(\"campaigns\") !== -1;\n  }\n  /* __fx:end */", "canSeeCampaigns()");
one('view === "campaigns" && !canSeeCampaigns()', '    if (view === "fxrates" && !canSeeFxRates()) {',
  '    if (view === "campaigns" && !canSeeCampaigns()) { toast("Campaigns isn\'t switched on for you. Ask your admin (Manage Visibility)."); return; }\n    if (view === "fxrates" && !canSeeFxRates()) {', "goToView gate");
one("cmpTile", '      // USD–INR Rates: admins always; everybody else when it is ticked in Manage Visibility',
  '      // cmpTile: Campaigns tile - admins + Manage Visibility (15 Dec 2026).\n' +
  '      modules = modules.filter(function (m) { return m.key !== "campaigns"; });\n' +
  '      if (canSeeCampaigns()) { var cmpDef = allModuleDefs.find(function (m) { return m.key === "campaigns"; }); if (cmpDef) modules.push(cmpDef); }\n' +
  '      // USD–INR Rates: admins always; everybody else when it is ticked in Manage Visibility', "tile shown by canSeeCampaigns()");
if (s === before) { console.log("\nnothing to do"); process.exit(0); }
fs.writeFileSync(F, s);
console.log("\n" + did + " edit(s), " + skipped + " already there.");
