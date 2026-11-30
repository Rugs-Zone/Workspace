/* patch-birthdays-module.js - 30 Nov 2026
 *
 * Adds the "Birthdays" module (modules/Birthday/module.html) to index.html the way
 * modules/README.md describes: the file is stored as base64 in BDAY_HTML_B64, plus a tile,
 * an iframe view and a loader that injects window.__RC_SSO__.
 *
 * ADMINS ONLY - the tile is only put in the grid, and the frame only loaded, for somebody
 * whose is_admin is set or whose Workspace role is admin / super_admin (canSeeBirthdays).
 *
 * Every edit carries a marker, so running this twice leaves index.html identical. It never
 * reads or rewrites the whole file by hand - each edit is one exact string.
 *
 * Run:  node server/patch-birthdays-module.js
 * (do NOT run build.bat - it rebuilds index.html from old module copies)
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const F = path.join(ROOT, "index.html");
const SRC = path.join(ROOT, "modules", "Birthday", "module.html");

let s = fs.readFileSync(F, "utf8");
const before = s;
const mod = fs.readFileSync(SRC);
const b64 = mod.toString("base64");
if (/<\/script>/i.test(mod.toString("utf8").slice(-20))) { /* a full page is expected - nothing to check */ }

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
const B64LINE = '<script>var BDAY_HTML_B64 = "' + b64 + '";</script>';
if (s.indexOf("var BDAY_HTML_B64") >= 0) {
  /* replace the existing one line, so re-running after an edit to the module works */
  const a = s.indexOf('<script>var BDAY_HTML_B64 = "');
  const e = s.indexOf("</script>", a) + "</script>".length;
  const old = s.slice(a, e);
  if (old === B64LINE) { skipped++; console.log("  already there: the module base64 (unchanged)"); }
  else { s = s.slice(0, a) + B64LINE + s.slice(e); did++; console.log("  the module base64 was refreshed from modules/Birthday/module.html"); }
} else {
  /* after the LAST existing *_HTML_B64 line */
  const m = [...s.matchAll(/<script>var [A-Z_]+_HTML_B64 = "[^"]*";<\/script>/g)];
  if (!m.length) throw new Error("no existing *_HTML_B64 line found in index.html");
  const last = m[m.length - 1];
  const at = last.index + last[0].length;
  s = s.slice(0, at) + "\n" + B64LINE + s.slice(at);
  did++;
  console.log("  the module base64 was added as BDAY_HTML_B64 (" + b64.length + " chars)");
}

/* ---- 2. the view (back button + loading overlay + iframe) ---- */
one(
  'id="view-birthdays"',
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  '    <!-- 30 Nov 2026: Birthdays (modules/Birthday/module.html, admins only) -->\n' +
  '    <div id="view-birthdays" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">\n' +
  '      <button class="embed-back-btn" data-goto="modules">← Back to Workspace</button>\n' +
  '      <div class="card embed-frame-wrap" style="padding:0;border-radius:0;border-width:0">\n' +
  '        <div class="embed-loading-overlay" id="birthdaysLoading"><span class="spinner"></span><span>Loading Birthdays…</span></div>\n' +
  '        <iframe id="birthdaysFrame" title="Birthdays" allow="clipboard-write"></iframe>\n' +
  '      </div>\n' +
  '    </div>\n\n' +
  '    <div id="view-myday" class="hidden" style="height:calc(100vh - var(--topbar-offset));display:flex;flex-direction:column">',
  "the Birthdays view (iframe + loading overlay)"
);

/* ---- 3. the tile ---- */
/* the marker is goto:, because key: "birthdays" already exists in MODULE_ACCESS_DEFS
   (the older in-page "Birthday Registry" per-person access tick) */
one(
  'goto: "birthdays"',
  '    { key: "plantelec", icon: "⚡", name: "Plant Electrical", status: "live", goto: "plantelec", category: "production" },',
  '    { key: "plantelec", icon: "⚡", name: "Plant Electrical", status: "live", goto: "plantelec", category: "production" },\n' +
  '    { key: "birthdays", icon: "🎂", name: "Birthdays", status: "live", goto: "birthdays", category: "people" },',
  "the Birthdays tile in MODULE_DEFS"
);

/* ---- 4. who may see it: is_admin, or the Workspace role admin / super_admin ---- */
one(
  "function canSeeBirthdays",
  "  function myWsRole() { return wsRole(state.doer); }",
  "  function myWsRole() { return wsRole(state.doer); }\n" +
  "  // 30 Nov 2026: Birthdays is for admins only - is_admin, or the role admin / super_admin.\n" +
  "  function canSeeBirthdays() {\n" +
  "    var d = state.doer;\n" +
  "    if (!d || state.demo) return false;\n" +
  "    var r = wsRole(d);\n" +
  "    return !!d.is_admin || r === \"admin\" || r === \"super_admin\";\n" +
  "  }",
  "canSeeBirthdays() next to the other role helpers"
);

/* ---- 5. the loader (its own __RC_SSO__: token, anon key, name, isAdmin) ---- */
one(
  "function loadBirthdaysFrame",
  "  var plantelecFrameLoaded = false;",
  "  // 30 Nov 2026: Birthdays. Its own loader rather than rcNewEmbed, because this module is\n" +
  "  // given the person's name and admin flag as well as the session token.\n" +
  "  var birthdaysFrameLoaded = false;\n" +
  "  function loadBirthdaysFrame() {\n" +
  "    if (birthdaysFrameLoaded || !canSeeBirthdays()) return;\n" +
  "    var frame = document.getElementById(\"birthdaysFrame\");\n" +
  "    var b64 = typeof BDAY_HTML_B64 !== \"undefined\" && BDAY_HTML_B64;\n" +
  "    if (!frame || !b64) return;\n" +
  "    wireEmbedFrameLoading(\"birthdaysFrame\", \"birthdaysLoading\", \"Birthdays\");\n" +
  "    var d = state.doer || {};\n" +
  "    var sso = { sessionToken: d.session_token || \"\", anonKey: ANON_KEY, name: d.delegation_name || d.name || \"\", isAdmin: !!d.is_admin };\n" +
  "    var html = new TextDecoder(\"utf-8\").decode(Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }));\n" +
  "    frame.srcdoc = \"<\" + \"script>window.__RC_SSO__=\" + JSON.stringify(sso).replace(/</g, \"\\\\u003c\") + \";<\" + \"/script>\" + html;\n" +
  "    birthdaysFrameLoaded = true;\n" +
  "  }\n" +
  "  var plantelecFrameLoaded = false;",
  "loadBirthdaysFrame() with window.__RC_SSO__"
);

/* ---- 6. Refresh on this page reloads the frame ---- */
one(
  "birthdays: function ()",
  "    messaging: function () { messagingFrameLoaded = false; loadMessagingFrame(); },",
  "    messaging: function () { messagingFrameLoaded = false; loadMessagingFrame(); },\n" +
  "    birthdays: function () { birthdaysFrameLoaded = false; loadBirthdaysFrame(); },",
  "Refresh reloads the Birthdays frame"
);

/* ---- 7. the view name is a real view ---- */
one(
  '"birthdays", "fxrates"',
  'var ALL_VIEWS = ["myday", "fxrates",',
  'var ALL_VIEWS = ["myday", "birthdays", "fxrates",',
  'birthdays added to ALL_VIEWS'
);

/* ---- 8. opening the view loads the frame ---- */
one(
  'if (view === "birthdays") loadBirthdaysFrame();',
  '    if (view === "messaging") loadMessagingFrame();',
  '    if (view === "messaging") loadMessagingFrame();\n' +
  '    if (view === "birthdays") loadBirthdaysFrame();',
  "goToView loads the Birthdays frame"
);

/* ---- 9. full-screen embed look, like every other module ---- */
one(
  'view === "birthdays" ||',
  'document.body.classList.toggle("embed-focus", view === "plantelec" ||',
  'document.body.classList.toggle("embed-focus", view === "birthdays" || view === "plantelec" ||',
  "the Birthdays view gets the full-screen embed look"
);

/* ---- 10. the tile itself, admins only ---- */
one(
  'bdDef = allModuleDefs.find',
  '      // 25 Nov 2026: the Server page is for admins only (the mail server refuses anybody else anyway)',
  '      // 30 Nov 2026: Birthdays is for admins only (canSeeBirthdays - is_admin or role admin / super_admin).\n' +
  '      modules = modules.filter(function (m) { return m.key !== "birthdays"; });\n' +
  '      if (canSeeBirthdays()) { var bdDef = allModuleDefs.find(function (m) { return m.key === "birthdays"; }); if (bdDef) modules.push(bdDef); }\n' +
  '      // 25 Nov 2026: the Server page is for admins only (the mail server refuses anybody else anyway)',
  "the Birthdays tile is only put in the grid for an admin"
);

if (s === before) { console.log("\nnothing to do - index.html already has the Birthdays module"); process.exit(0); }
fs.writeFileSync(F, s);
console.log("\n" + did + " edit(s), " + skipped + " already there. index.html written (" + s.length + " chars).");
