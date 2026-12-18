/* 18 Dec 2026 — wire the "HRMS" screen (module key "hrms") into index.html.
 *
 * The screen lives in server/hrms.view.js — edit that file and run this again (the block
 * between the markers is replaced, never doubled). Backend: edge function hrms-api, tables
 * hr_* and pg_cron job hrms-sync-tick are already live and are not touched here.
 *
 * Also (step 8) switches the old Punch In/Out off — see the note there.
 * Same places every native Workspace screen uses (see patch-fx-rates.js):
 *   1 markup · 2 code · 3 tile · 4 ALL_VIEWS · 5 render call · 6 access check · 7 tile for admins
 * Access: admins always; everybody else when "HRMS" is ticked in Manage Visibility
 * (the same rule hrms-api enforces on the server).
 *
 *   node server/patch-hrms.js            (run it from the Workspace folder)
 */
const fs = require('fs');
const F = process.argv[2] || 'index.html';
let s = fs.readFileSync(F, 'utf8');
const nl = s.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const R = (x) => x.replace(/\n/g, nl);
let n = 0;
function one(find, repl, what) {
  const f = R(find);
  const c = s.split(f).length - 1;
  if (c !== 1) throw new Error('expected 1 match for ' + what + ', found ' + c);
  s = s.replace(f, () => R(repl));
  n++;
  console.log('  ok  ' + what);
}
function already(probe, what) {
  if (s.indexOf(R(probe)) >= 0) { console.log('  --  ' + what + ': already there'); return true; }
  return false;
}

/* ---- 1. the screen's markup ---- */
if (!already('id="view-hrms"', 'screen markup')) {
  one(
`    <div id="view-fxrates" class="hidden">`,
`    <div id="view-hrms" class="hidden">
      <div class="page-head">
        <h2>HRMS 🧑‍💼</h2>
      </div>
      <div class="page-sub" style="margin-top:-14px">Employees, attendance and punches from the HRMS, read-only. Connect the key once; it then syncs by itself.</div>
      <div id="hrmsWrap"></div>
    </div>
    <div id="view-fxrates" class="hidden">`,
    'screen markup'
  );
}

/* ---- 2. the code ---- */
const S0 = '  /* __hrms:start */', S1 = '  /* __hrms:end */';
const view = fs.readFileSync(__dirname + '/hrms.view.js', 'utf8').replace(/\r\n/g, '\n').trim();
if (view.indexOf('</script') >= 0) throw new Error('view must not contain </script');
const block = [S0, view.split('\n').map((l) => (l ? '  ' + l : l)).join('\n'), S1].join('\n');
if (s.indexOf(S0) >= 0) {
  const a = s.indexOf(S0), b = s.indexOf(S1) + S1.length;
  s = s.slice(0, a) + R(block) + s.slice(b);
  n++;
  console.log('  ok  code (block replaced)');
} else {
  one('  function opsApi(action, payload) {', block + '\n  function opsApi(action, payload) {', 'code');
}

/* ---- 3. the tile ---- */
if (!already('key: "hrms"', 'tile')) {
  one(
`    { key: "fxrates", icon: "💵", name: "USD–INR Rates", status: "live", goto: "fxrates", category: "work" },`,
`    { key: "fxrates", icon: "💵", name: "USD–INR Rates", status: "live", goto: "fxrates", category: "work" },
    { key: "hrms", icon: "🧑‍💼", name: "HRMS", status: "live", goto: "hrms", category: "work" },`,
    'tile'
  );
}

/* ---- 4. ALL_VIEWS ---- */
if (!already('"fxrates", "hrms"', 'ALL_VIEWS')) {
  one('"fxrates", "plantelec",', '"fxrates", "hrms", "plantelec",', 'ALL_VIEWS');
}

/* ---- 5. the render call ---- */
if (!already('if (view === "hrms") renderHrms();', 'render call')) {
  one(
'    if (view === "fxrates") renderFxRates();',
'    if (view === "fxrates") renderFxRates();\n    if (view === "hrms") renderHrms();',
    'render call'
  );
}

/* ---- 6. the "can you open it" check ---- */
if (!already('if (view === "hrms" && !canSeeHrms())', 'access check')) {
  one(
'    if (view === "fxrates" && !canSeeFxRates()) {',
'    if (view === "hrms" && !canSeeHrms()) { toast("HRMS isn\'t switched on for you. Ask your admin (Manage Visibility)."); return; }\n    if (view === "fxrates" && !canSeeFxRates()) {',
    'access check'
  );
}

/* ---- 7. admins always see the tile ---- */
if (!already('m.key !== "hrms"', 'tile for admins')) {
  one(
`      // Spare Parts: admins + people given it in Module access.`,
`      // HRMS: admins always; everybody else when it is ticked in Manage Visibility.
      modules = modules.filter(function (m) { return m.key !== "hrms"; });
      if (canSeeHrms()) { var hrmsDef = allModuleDefs.find(function (m) { return m.key === "hrms"; }); if (hrmsDef) modules.push(hrmsDef); }
      // Spare Parts: admins + people given it in Module access.`,
    'tile for admins'
  );
}

/* ---- 8. attendance now comes from the HRMS: the old Punch In / Punch Out goes quiet ----
 * Nothing is deleted. window.HRMS_ATT (set in hrms.view.js) turns off: the punch widget, the
 * "punch out before leaving?" question at log-out, the start-of-session nudges and the old
 * Attendance page, which becomes "My Attendance" (renderMyAttendance). The old deleg_attendance
 * rows and the attendancePunchIn/Out server actions stay untouched, so this can be switched back
 * by setting window.HRMS_ATT = false. */
if (!already('if (window.HRMS_ATT) { renderMyAttendance(); return; }', 'attendance page')) {
  one(
'  function renderAttendancePage() {\n    if (!state.doer) return;',
'  function renderAttendancePage() {\n    if (!state.doer) return;\n    if (window.HRMS_ATT) { renderMyAttendance(); return; }',
    'attendance page'
  );
}
if (!already('if (window.HRMS_ATT) { var aw = document.getElementById("attendWidget");', 'punch widget')) {
  one(
'  function renderAttendanceWidget() {\n    var wrap = document.getElementById("attendWidget");',
'  function renderAttendanceWidget() {\n    if (window.HRMS_ATT) { var aw = document.getElementById("attendWidget"); if (aw) aw.classList.add("hidden"); return; }\n    var wrap = document.getElementById("attendWidget");',
    'punch widget'
  );
}
if (!already('!window.HRMS_ATT && today && today.punch_in_at', 'logout question')) {
  one(
'    if (today && today.punch_in_at && !today.punch_out_at) {\n      openModal(\n        "<h3>🕒 Punch out before leaving?</h3>"',
'    if (!window.HRMS_ATT && today && today.punch_in_at && !today.punch_out_at) {\n      openModal(\n        "<h3>🕒 Punch out before leaving?</h3>"',
    'logout question'
  );
}
if (!already('if (window.HRMS_ATT) return;', 'session nudges')) {
  one(
'  function initAttendanceForSession() {\n    if (!state.doer) return;',
'  function initAttendanceForSession() {\n    if (!state.doer) return;\n    if (window.HRMS_ATT) return;',
    'session nudges'
  );
}

fs.writeFileSync(F, s);
console.log('patch-hrms: ' + n + ' edits applied to ' + F);
