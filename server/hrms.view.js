/* ===========================================================================
   HRMS — the Workspace screen (module key "hrms"). 18 Dec 2026.

   Embedded into index.html by server/patch-hrms.js between __hrms:start /
   __hrms:end. Edit THIS file, then re-run the patch.

   Backend: edge function hrms-api (hrState / hrData / hrSaveKey / hrSaveConfig /
   hrProbe / hrSync / hrTick) and the RLS-locked tables hr_config, hr_secret,
   hr_employees, hr_attendance, hr_punches, hr_sync_log. The Client-Secret is
   written by this screen and never comes back to a page.
   Admins see everything and can change it; people ticked "HRMS" in Manage
   Visibility can look at the data only.
   House style: ES5, the Workspace's own tokens and helpers (esc, toast).
   =========================================================================== */

var HRMS_FN_URL = SUPABASE_URL + "/functions/v1/hrms-api";

function hrmsApi(action, payload) {
  if (state.demo) return Promise.reject(new Error("Not available in demo mode."));
  return fetch(HRMS_FN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + ANON_KEY, "apikey": ANON_KEY },
    body: JSON.stringify(Object.assign({ action: action, session_token: (state.doer || {}).session_token || "" }, payload || {}))
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok || !j.ok) {
        var m = j.error || ("HTTP " + r.status);
        if (r.status === 401) m = "HRMS isn't switched on for your login yet. Ask an admin to tick “HRMS” in Manage Visibility.";
        throw new Error(m);
      }
      return j;
    });
  });
}

function canSeeHrms() {
  if (!state.doer) return false;
  if (state.doer.is_admin) return true;
  var vis = deskVisibleModules();
  return Array.isArray(vis) && vis.indexOf("hrms") !== -1;
}

function hrmsCss() {
  if (document.getElementById("hrms-css")) return;
  var s = document.createElement("style");
  s.id = "hrms-css";
  s.textContent = [
    ".hrms-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:14px}",
    ".hrms-tile{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px}",
    ".hrms-tile b{display:block;font-size:28px;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--ink)}",
    ".hrms-tile span{color:var(--sub);font-size:12.5px}",
    ".hrms-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:14px}",
    ".hrms-card h3{margin:0 0 4px;font-size:16px}",
    ".hrms-card .sub{color:var(--sub);font-size:13px;margin-bottom:12px}",
    ".hrms-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}",
    ".hrms-grid>*{min-width:0}",
    ".hrms-f label{display:block;font-size:12px;font-weight:700;color:var(--sub);margin-bottom:4px}",
    ".hrms-f input,.hrms-f select{width:100%;box-sizing:border-box}",
    ".hrms-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}",
    ".hrms-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--sub) 16%,transparent);color:var(--ink)}",
    ".hrms-pill.ok{background:color-mix(in srgb,var(--ok) 18%,transparent);color:var(--ok)}",
    ".hrms-pill.bad{background:color-mix(in srgb,var(--bad) 16%,transparent);color:var(--bad)}",
    ".hrms-box{max-height:460px;overflow:auto;border:1px solid var(--line);border-radius:12px}",
    ".hrms-box table{width:100%;border-collapse:collapse;font-size:13.5px;min-width:max-content}",
    ".hrms-box th,.hrms-box td{padding:8px 12px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}",
    ".hrms-box th{position:sticky;top:0;background:var(--card);z-index:1;font-size:12px;color:var(--sub);font-weight:700}",
    ".hrms-box tr:last-child td{border-bottom:0}",
    ".hrms-pre{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:12px/1.5 ui-monospace,Consolas,monospace;max-height:320px;overflow:auto;white-space:pre-wrap;word-break:break-word;margin-top:10px}",
    ".hrms-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".hrms-bar input{flex:1 1 200px;min-width:0}",
    ".hrms-chips{display:flex;flex-wrap:wrap;gap:6px}"
  ].join("");
  document.head.appendChild(s);
}

function hrmsTab() { return state.hrmsTab || "connect"; }
function hrmsDt(v) { if (!v) return "—"; try { return new Date(v).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }); } catch (e) { return String(v); } }
function hrmsDay(v) { if (!v) return "—"; try { return new Date(v + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }); } catch (e) { return String(v); } }

function renderHrms() {
  hrmsCss();
  var wrap = document.getElementById("hrmsWrap");
  if (!wrap) return;
  if (!wrap.getAttribute("data-wired")) {
    wrap.setAttribute("data-wired", "1");
    wrap.addEventListener("click", hrmsClick);
    wrap.addEventListener("input", function (e) {
      if (e.target && e.target.id === "hrmsQ") { clearTimeout(state._hrmsT); state._hrmsT = setTimeout(function () { state.hrmsQ = e.target.value; hrmsLoadData(); }, 250); }
    });
    wrap.addEventListener("change", function (e) {
      if (e.target && e.target.id === "hrmsDate") { state.hrmsDate = e.target.value; hrmsLoadData(); }
    });
  }
  if (!state.hrms) wrap.innerHTML = '<div class="empty">Loading HRMS…</div>';
  hrmsApi("hrState").then(function (res) { state.hrms = res; paintHrms(); })
    .catch(function (e) {
      wrap.innerHTML = '<div class="empty"><p>' + esc(e.message) + '</p><button class="btn" data-hrms="reload">Try again</button></div>';
    });
}

function paintHrms() {
  var wrap = document.getElementById("hrmsWrap");
  if (!wrap) return;
  var h = state.hrms || {}, c = h.config || {}, t = hrmsTab();
  var tabs = [["connect", "🔌 Connect"], ["employees", "👥 Employees"], ["attendance", "🗓 Attendance"], ["punches", "🕒 Punches"]];
  var html = '<div class="tabs" role="tablist">' + tabs.map(function (x) {
    return '<button class="tab' + (x[0] === t ? " active" : "") + '" role="tab" aria-selected="' + (x[0] === t) + '" data-hrms="tab" data-tab="' + x[0] + '">' + x[1] + "</button>";
  }).join("") + "</div>";
  html += '<div class="hrms-tiles" style="margin-top:12px">' +
    '<div class="hrms-tile"><b>' + (h.counts || {}).employees + '</b><span>Employees synced</span></div>' +
    '<div class="hrms-tile"><b>' + (h.counts || {}).attendance + '</b><span>Attendance days</span></div>' +
    '<div class="hrms-tile"><b>' + (h.counts || {}).punches + '</b><span>Punches</span></div>' +
    '<div class="hrms-tile"><b style="font-size:17px;padding-top:8px">' + (c.last_ok_at ? esc(hrmsDt(c.last_ok_at)) : "Never") + '</b><span>Last good sync</span></div></div>';
  html += '<div id="hrmsBody"></div>';
  wrap.innerHTML = html;
  if (t === "connect") paintHrmsConnect(); else hrmsLoadData();
}

function paintHrmsConnect() {
  var body = document.getElementById("hrmsBody"); if (!body) return;
  var h = state.hrms || {}, c = h.config || {}, k = h.key || {}, edit = !!h.can_edit;
  var dis = edit ? "" : " disabled";
  var out = "";
  out += '<div class="hrms-card"><h3>Status</h3><div class="hrms-chips">' +
    '<span class="hrms-pill ' + (k.set ? "ok" : "bad") + '">' + (k.set ? "Key saved" : "No key yet") + "</span>" +
    '<span class="hrms-pill ' + (c.enabled ? "ok" : "") + '">' + (c.enabled ? "Auto-sync on · every " + c.interval_min + " min" : "Auto-sync off") + "</span>" +
    (c.last_error ? '<span class="hrms-pill bad">Last error: ' + esc(c.last_error) + "</span>" : "") + "</div></div>";
  out += '<div class="hrms-card"><h3>1 · Paste the key from HRMS</h3><div class="sub">HRMS → API Apps → your app. The secret is shown there only once. It is stored on the server and never shown here again' + (k.client_id ? " (saved Client-Id: " + esc(k.client_id) + ")" : "") + '.</div>' +
    '<div class="hrms-grid"><div class="hrms-f"><label>X-Client-Id</label><input id="hrmsCid" autocomplete="off" spellcheck="false" placeholder="hrc_…"' + dis + "></div>" +
    '<div class="hrms-f"><label>X-Client-Secret</label><input id="hrmsSec" type="password" autocomplete="new-password" spellcheck="false" placeholder="' + (k.set ? "leave empty to keep the saved one" : "hrs_…") + '"' + dis + "></div></div>" +
    '<div class="hrms-row"><button class="btn" data-hrms="savekey"' + dis + ">Save key</button></div></div>";
  out += '<div class="hrms-card"><h3>2 · Address and what to read</h3><div class="sub">The address ends with index.php; each path below is added to it. Use “Test” to see what an address really returns.</div>' +
    '<div class="hrms-grid"><div class="hrms-f"><label>HRMS address</label><input id="hrmsBase" value="' + esc(c.base_url || "") + '"' + dis + "></div>" +
    '<div class="hrms-f"><label>Employees path</label><input id="hrmsEp" value="' + esc(c.emp_path || "") + '"' + dis + "></div>" +
    '<div class="hrms-f"><label>Attendance path</label><input id="hrmsAp" value="' + esc(c.att_path || "") + '"' + dis + "></div>" +
    '<div class="hrms-f"><label>Punches path</label><input id="hrmsPp" value="' + esc(c.punch_path || "") + '"' + dis + "></div>" +
    '<div class="hrms-f"><label>Sync every</label><select id="hrmsInt"' + dis + ">" + [10, 15, 30, 60].map(function (n) { return '<option value="' + n + '"' + (c.interval_min === n ? " selected" : "") + ">" + n + " minutes</option>"; }).join("") + "</select></div></div>" +
    '<div class="hrms-row"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="hrmsOn"' + (c.enabled ? " checked" : "") + dis + "> Keep syncing automatically</label>" +
    '<button class="btn" data-hrms="saveconf"' + dis + ">Save settings</button></div></div>";
  out += '<div class="hrms-card"><h3>3 · Test and sync</h3><div class="sub">Test shows the first rows HRMS sends, so we can check the field names. Nothing is saved by a test.</div>' +
    '<div class="hrms-row" style="margin-top:0"><input id="hrmsProbe" value="/companies" style="flex:1 1 220px;min-width:0"' + dis + ">" +
    '<button class="btn secondary" data-hrms="probe"' + dis + ">Test this path</button>" +
    '<button class="btn secondary" data-hrms="probe3"' + dis + ">Test employees, attendance, punches</button></div>" +
    '<div class="hrms-row"><button class="btn" data-hrms="sync" data-what="all"' + dis + ">Sync now (last 2 days)</button>" +
    '<button class="btn secondary" data-hrms="sync" data-what="employees"' + dis + ">Employees only</button>" +
    '<button class="btn secondary" data-hrms="sync" data-what="backfill"' + dis + ">Load last 30 days</button></div>" +
    '<div id="hrmsOut"></div></div>';
  var logs = h.logs || [];
  out += '<div class="hrms-card"><h3>Sync log</h3>' + (logs.length ? '<div class="hrms-box"><table><thead><tr><th>When</th><th>What</th><th>By</th><th>Result</th><th>Rows</th><th>Pages</th><th>Time</th></tr></thead><tbody>' +
    logs.map(function (l) {
      return "<tr><td>" + esc(hrmsDt(l.at)) + "</td><td>" + esc(l.what) + "</td><td>" + esc(l.by || "") + '</td><td><span class="hrms-pill ' + (l.ok ? "ok" : "bad") + '">' + (l.ok ? "OK" : "Failed") + "</span>" + (l.error ? " " + esc(l.error) : "") + "</td><td>" + (l.upserted || 0) + " / " + (l.fetched || 0) + "</td><td>" + (l.pages || 0) + "</td><td>" + Math.round((l.ms || 0) / 100) / 10 + "s</td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="empty">No sync has run yet.</div>') + "</div>";
  out += edit ? hrmsUnmatchedCard() : "";
  body.innerHTML = out;
}

function hrmsLoadData() {
  var body = document.getElementById("hrmsBody"); if (!body) return;
  var t = hrmsTab();
  var bar = '<div class="hrms-bar"><input id="hrmsQ" type="search" placeholder="Search name, code, department" value="' + esc(state.hrmsQ || "") + '">' +
    (t === "attendance" ? '<input id="hrmsDate" type="date" style="flex:0 0 auto" value="' + esc(state.hrmsDate || "") + '">' : "") + "</div>";
  if (!document.getElementById("hrmsQ")) body.innerHTML = bar + '<div id="hrmsList"><div class="empty">Loading…</div></div>';
  hrmsApi("hrData", { kind: t, q: state.hrmsQ || "", date: state.hrmsDate || "" }).then(function (r) {
    var list = document.getElementById("hrmsList"); if (!list) return;
    if (t === "attendance" && !state.hrmsDate) { state.hrmsDate = r.date; var di = document.getElementById("hrmsDate"); if (di) di.value = r.date; }
    if (!r.rows.length) { list.innerHTML = '<div class="empty"><p>Nothing here yet.</p><p class="sub">Save the key on the Connect tab and run “Sync now”.</p></div>'; return; }
    var head, row;
    if (t === "employees") {
      head = ["Code", "Name", "Department", "Designation", "Mobile", "Email", "Birthday", "Joined", "Status"];
      row = function (x) { return [x.emp_code || x.emp_key, x.name, x.department, x.designation, x.mobile, x.email, x.dob ? hrmsDay(x.dob) : "", x.doj ? hrmsDay(x.doj) : "", x.active ? "Active" : "Left"]; };
    } else if (t === "attendance") {
      head = ["Code", "Name", "Department", "Status", "In", "Out", "Hours"];
      row = function (x) { return [x.emp_code, x.name, x.department, x.status, x.in_time, x.out_time, x.hours]; };
    } else {
      head = ["When", "Code", "Name", "Direction", "Device"];
      row = function (x) { return [hrmsDt(x.punched_at), x.emp_code, x.name, x.direction, x.device]; };
    }
    var chips = "";
    if (t === "attendance" && r.tally) chips = '<div class="hrms-chips" style="margin-bottom:10px">' + Object.keys(r.tally).map(function (s) { return '<span class="hrms-pill">' + esc(s) + " · " + r.tally[s] + "</span>"; }).join("") + "</div>";
    list.innerHTML = chips + '<div class="hrms-box"><table><thead><tr>' + head.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr></thead><tbody>" +
      r.rows.map(function (x) { return "<tr>" + row(x).map(function (v) { return "<td>" + esc(v === null || v === undefined || v === "" ? "—" : v) + "</td>"; }).join("") + "</tr>"; }).join("") +
      '</tbody></table></div><div class="sub" style="margin-top:8px;color:var(--sub);font-size:12.5px">' + r.rows.length + (r.total > r.rows.length ? " of " + r.total : "") + " shown</div>";
  }).catch(function (e) { var list = document.getElementById("hrmsList"); if (list) list.innerHTML = '<div class="empty"><p>' + esc(e.message) + "</p></div>"; });
}

function hrmsVal(id) { var el = document.getElementById(id); return el ? el.value : ""; }
function hrmsOut(html) { var o = document.getElementById("hrmsOut"); if (o) o.innerHTML = html; }
function hrmsBusy(btn, on) { if (!btn) return; btn.disabled = on; if (on) btn.setAttribute("data-t", btn.textContent), btn.textContent = "Working…"; else if (btn.getAttribute("data-t")) btn.textContent = btn.getAttribute("data-t"); }

function hrmsProbe(paths, btn) {
  hrmsBusy(btn, true);
  var chain = Promise.resolve(), html = "";
  paths.forEach(function (p) {
    chain = chain.then(function () {
      return hrmsApi("hrProbe", { path: p }).then(function (r) {
        html += '<div class="hrms-pre"><b>' + esc(p) + "</b> — " + r.count + " rows · fields at top: " + esc(Array.isArray(r.top_level) ? r.top_level.join(", ") : r.top_level) + "\n" + esc(JSON.stringify(r.sample && r.sample.length ? r.sample : r.raw_sample, null, 2)) + "</div>";
      }).catch(function (e) { html += '<div class="hrms-pre" style="border-color:var(--bad)"><b>' + esc(p) + "</b> — " + esc(e.message) + "</div>"; });
    });
  });
  chain.then(function () { hrmsOut(html); hrmsBusy(btn, false); });
}

function hrmsClick(e) {
  var b = e.target.closest ? e.target.closest("[data-hrms]") : null; if (!b) return;
  var a = b.getAttribute("data-hrms"), h = state.hrms || {}, c = h.config || {};
  if (a === "reload") { state.hrms = null; renderHrms(); return; }
  if (a === "tab") { state.hrmsTab = b.getAttribute("data-tab"); state.hrmsQ = ""; paintHrms(); return; }
  if (a === "savekey") {
    var cid = hrmsVal("hrmsCid").trim(), sec = hrmsVal("hrmsSec").trim();
    if (!cid) { toast("Paste the Client-Id first.", true); return; }
    hrmsBusy(b, true);
    hrmsApi("hrSaveKey", { client_id: cid, client_secret: sec }).then(function () { toast("Key saved."); state.hrms = null; renderHrms(); })
      .catch(function (er) { toast(er.message, true); }).then(function () { hrmsBusy(b, false); });
    return;
  }
  if (a === "saveconf") {
    hrmsBusy(b, true);
    hrmsApi("hrSaveConfig", { base_url: hrmsVal("hrmsBase"), emp_path: hrmsVal("hrmsEp"), att_path: hrmsVal("hrmsAp"), punch_path: hrmsVal("hrmsPp"), interval_min: Number(hrmsVal("hrmsInt")), enabled: !!(document.getElementById("hrmsOn") || {}).checked })
      .then(function () { toast("Settings saved."); state.hrms = null; renderHrms(); })
      .catch(function (er) { toast(er.message, true); }).then(function () { hrmsBusy(b, false); });
    return;
  }
  if (a === "probe") { hrmsProbe([hrmsVal("hrmsProbe") || "/companies"], b); return; }
  if (a === "probe3") { hrmsProbe([c.emp_path, c.att_path, c.punch_path], b); return; }
  if (a === "unmatched") { hrmsShowUnmatched(b); return; }
  if (a === "link") {
    var doc = b.getAttribute("data-doc"), inp = document.querySelector('[data-code-for="' + doc + '"]');
    var code = inp ? inp.value.trim() : ""; if (!code) { toast("Type the HRMS code first.", true); return; }
    hrmsBusy(b, true);
    hrmsApi("hrLink", { doc_id: doc, emp_code: code }).then(function (r) { toast("Linked to " + r.name + "."); b.closest("tr").remove(); })
      .catch(function (er) { toast(er.message, true); }).then(function () { hrmsBusy(b, false); });
    return;
  }
  if (a === "sync") {
    var what = b.getAttribute("data-what"), days = 2;
    if (what === "backfill") {
      if (!confirm("Load the last 35 days of attendance and punches? It runs in 7-day steps and takes a minute or two.")) return;
      b.disabled = true; var step = 0, steps = [];
      for (var wk = 0; wk < 5; wk++) { steps.push(["attendance", wk * 7]); steps.push(["punches", wk * 7]); }
      var failed = 0;
      var runStep = function () {
        if (step >= steps.length) { b.disabled = false; b.textContent = "Load last 30 days"; toast(failed ? "Done, but " + failed + " step(s) failed — see the log." : "Last 35 days loaded."); state.hrms = null; renderHrms(); return; }
        var st = steps[step++]; b.textContent = "Loading… " + step + "/" + steps.length;
        hrmsApi("hrSync", { what: st[0], days: 6, end_offset: st[1] }).then(function (r) { if ((r.synced || []).some(function (x) { return !x.ok; })) failed++; })
          .catch(function () { failed++; }).then(runStep);
      };
      runStep(); return;
    }
    hrmsBusy(b, true);
    hrmsApi("hrSync", { what: what, days: days }).then(function (r) {
      var bad = (r.synced || []).filter(function (x) { return !x.ok; });
      toast(bad.length ? "Sync finished with errors — see the log." : "Sync done.", !!bad.length);
      state.hrms = null; renderHrms();
    }).catch(function (er) { toast(er.message, true); }).then(function () { hrmsBusy(b, false); });
  }
}


/* ---------------------------------------------------------------------------
   Attendance now comes from the HRMS, not from the old Punch In / Punch Out.
   window.HRMS_ATT = true switches the old punch widget, the log-out question,
   the reminders and the old Attendance page off (patch-hrms.js wires that),
   and the Attendance tile shows renderMyAttendance() below instead.
   Every signed-in person sees only their own days (hrMine on the server).
   --------------------------------------------------------------------------- */
window.HRMS_ATT = true;

function hrmsMonthRange(ym) {
  var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
  var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: ym + "-01", to: ym + "-" + (last < 10 ? "0" : "") + last };
}
function hrmsIstMonth() { return new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 7); }
function hrmsShiftMonth(ym, n) { var d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1)); return d.toISOString().slice(0, 7); }
function hrmsMonthName(ym) { try { return new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) { return ym; } }
function hrmsDayLabel(d) { try { return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" }); } catch (e) { return d; } }
function hrmsKind(x) {
  var st = String(x.status || "").trim();
  if (/^(p|pr|present)\b/i.test(st)) return "ok";
  if (/^(a|ab|absent)\b/i.test(st)) return "bad";
  if (!st && x.punches && x.punches.length) return "ok";
  return "";
}

function renderMyAttendance() {
  hrmsCss();
  var view = document.getElementById("view-attendance"); if (!view) return;
  var host = document.getElementById("attendHrms");
  if (!host) {
    host = document.createElement("div"); host.id = "attendHrms";
    var head = view.querySelector(".page-head");
    if (head && head.nextSibling) view.insertBefore(host, head.nextSibling); else view.appendChild(host);
    host.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-myatt]") : null; if (!b) return;
      var a = b.getAttribute("data-myatt");
      if (a === "prev") state.myAttMonth = hrmsShiftMonth(state.myAttMonth || hrmsIstMonth(), -1);
      else if (a === "next") state.myAttMonth = hrmsShiftMonth(state.myAttMonth || hrmsIstMonth(), 1);
      else if (a === "team") { switchView("hrms"); return; }
      else if (a === "reload") { /* fall through to reload */ }
      renderMyAttendance();
    });
  }
  /* the old punch page: everything except the heading and our block is hidden */
  Array.prototype.forEach.call(view.children, function (c) { if (c !== host && !c.classList.contains("page-head")) c.classList.add("hidden"); });
  var qr = document.getElementById("attendQrBtn"); if (qr) qr.classList.add("hidden");
  var h2 = view.querySelector(".page-head h2"); if (h2) h2.textContent = "My Attendance";
  var ym = state.myAttMonth || (state.myAttMonth = hrmsIstMonth());
  var rg = hrmsMonthRange(ym);
  host.innerHTML = '<div class="empty">Loading your attendance…</div>';
  hrmsApi("hrMine", { from: rg.from, to: rg.to }).then(function (r) {
    if (state.myAttMonth !== ym) return;
    if (!r.linked) {
      host.innerHTML = '<div class="hrms-card"><h3>We couldn\'t find you in the HRMS yet</h3><div class="sub">Your Rugs Zone login isn\'t matched to an employee in the attendance system. Please tell HR or an admin — they can link you with your employee code in HRMS → Connect.</div></div>';
      return;
    }
    var e = r.employee || {}, days = r.days || [];
    var present = 0, absent = 0, hrs = 0, hrsN = 0;
    days.forEach(function (x) { var k = hrmsKind(x); if (k === "ok") present++; else if (k === "bad") absent++; if (x.hours != null && Number(x.hours) > 0) { hrs += Number(x.hours); hrsN++; } });
    var isCur = ym >= hrmsIstMonth();
    var html = '<div class="hrms-card" style="display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between">' +
      '<div><h3 style="margin:0">' + esc(e.name || "") + '</h3><div class="sub" style="margin:2px 0 0">' + esc([e.emp_code ? "Code " + e.emp_code : "", e.department, e.designation].filter(Boolean).join(" · ")) + '</div></div>' +
      '<div class="hrms-row" style="margin:0"><button class="btn secondary" data-myatt="prev" aria-label="Previous month">‹</button><b style="min-width:130px;text-align:center">' + esc(hrmsMonthName(ym)) + '</b><button class="btn secondary" data-myatt="next" aria-label="Next month"' + (isCur ? " disabled" : "") + '>›</button>' +
      (canSeeHrms() ? '<button class="btn secondary" data-myatt="team">Team attendance</button>' : "") + '</div></div>';
    html += '<div class="hrms-tiles"><div class="hrms-tile"><b>' + present + '</b><span>Days present</span></div><div class="hrms-tile"><b>' + absent + '</b><span>Days absent</span></div><div class="hrms-tile"><b>' + (hrsN ? (Math.round(hrs / hrsN * 10) / 10) : "—") + '</b><span>Average hours a day</span></div></div>';
    if (!days.length) {
      html += '<div class="empty"><p>No attendance for ' + esc(hrmsMonthName(ym)) + ' yet.</p><p class="sub">Punches from the machines arrive here within a few minutes.</p></div>';
    } else {
      html += '<div class="hrms-box"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Hours</th><th>Punch times</th></tr></thead><tbody>' +
        days.map(function (x) {
          var k = hrmsKind(x), st = x.status || (x.punches && x.punches.length ? "Present" : "—");
          return "<tr><td>" + esc(hrmsDayLabel(x.date)) + '</td><td><span class="hrms-pill ' + k + '">' + esc(st) + "</span></td><td>" + esc(x.in || "—") + "</td><td>" + esc(x.out || "—") + "</td><td>" + (x.hours != null ? esc(x.hours) : "—") + "</td><td>" + esc((x.punches || []).join("  ·  ") || "—") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }
    html += '<div class="sub" style="margin-top:8px;color:var(--sub);font-size:12.5px">Times are from the punching machines (India time)' + (r.synced_at ? ". Last updated " + esc(hrmsDt(r.synced_at)) : "") + ".</div>";
    host.innerHTML = html;
  }).catch(function (er) {
    host.innerHTML = '<div class="empty"><p>' + esc(er.message) + '</p><button class="btn" data-myatt="reload">Try again</button></div>';
  });
}

/* admin: staff whose login can't be matched to an HRMS employee */
function hrmsUnmatchedCard() {
  return '<div class="hrms-card"><h3>4 · Staff not matched yet</h3><div class="sub">A person is matched by employee code, then mobile number, then exact name. Anyone left over can be linked here with their HRMS code.</div>' +
    '<div class="hrms-row" style="margin-top:0"><button class="btn secondary" data-hrms="unmatched">Show unmatched staff</button></div><div id="hrmsUnm"></div></div>';
}
function hrmsShowUnmatched(b) {
  hrmsBusy(b, true);
  hrmsApi("hrUnmatched").then(function (r) {
    var box = document.getElementById("hrmsUnm"); if (!box) return;
    if (!r.rows.length) { box.innerHTML = '<div class="empty">Everyone is matched.</div>'; return; }
    box.innerHTML = '<div class="hrms-box" style="margin-top:10px"><table><thead><tr><th>Name</th><th>Mobile</th><th>HRMS code</th><th></th></tr></thead><tbody>' +
      r.rows.map(function (x) { return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.phone || "—") + '</td><td><input data-code-for="' + esc(x.doc_id) + '" style="width:110px" placeholder="e.g. 6735" value="' + esc(x.emp_code || "") + '"></td><td><button class="btn secondary" data-hrms="link" data-doc="' + esc(x.doc_id) + '">Link</button></td></tr>'; }).join("") + "</tbody></table></div>";
  }).catch(function (er) { toast(er.message, true); }).then(function () { hrmsBusy(b, false); });
}
