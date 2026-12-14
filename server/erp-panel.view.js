/* ============ 🔌 Connect ERP API (Buyer Order Dashboard) ============
   One panel, used in two places (same as the auto-email panel):
     • Rugs-Zone → Buyer Order Dashboard → "🔌 Connect ERP API"   (Workspace admins + "buyerorder" right)
     • Buyer Admin → "🔌 ERP API" tab                              (super admins)
   Everything runs on the server (buyer-orders-api → boErpGet / boErpSave / boErpTest / boErpSyncNow / boErpCompare).
   The API key / token / password is sent once when saved and never comes back: the page only shows "•••• saved". */
window.RCErp = (function () {
  var FN = "https://asbgfjngxsabnnzgxugu.supabase.co/functions/v1/buyer-orders-api";
  var KEY = "sb_publishable_puw8o_XzDvXmitIaNZvCtQ_5UGjXTBB";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function call(auth, action, payload) {
    return fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + KEY, "apikey": KEY },
      body: JSON.stringify(Object.assign({ action: action }, auth, payload || {})) })
      .then(function (r) { return r.json().then(function (j) { if (!j.ok) throw new Error(j.error || ("HTTP " + r.status)); return j.data; }); });
  }
  function when(iso) { if (!iso) return "never"; var d = new Date(iso); return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + ", " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }
  // name hints for the auto-suggest (compared after lower-casing and dropping everything but letters/digits)
  var HINTS = {
    buyer_code: ["buyercode", "buyer", "customercode", "customer", "partycode", "party", "client", "cust"],
    so_no: ["sono", "so", "salesorder", "salesorderno", "orderno", "ordernumber", "iono", "io", "order"],
    po_no: ["buyerpo", "buyerpono", "pono", "po", "customerpo", "purchaseorder", "ponumber"],
    line_no: ["lineno", "line", "linenumber", "srno", "seq", "itemno", "lineid"],
    sku: ["sku", "skuno", "style", "styleno", "itemcode", "article", "articleno", "design", "designno"],
    description: ["description", "desc", "itemname", "product", "productname", "title", "name"],
    qty: ["qty", "quantity", "orderqty", "orderquantity", "pcs"],
    unit: ["unit", "uom", "units"],
    value: ["value", "amount", "totalvalue", "total", "netamount"],
    order_date: ["orderdate", "sodate", "podate", "createdat", "orderedon"],
    ship_date: ["shipdate", "deliverydate", "etd", "exfactory", "exfactorydate", "dispatchdate", "duedate"],
    shipped_qty: ["shippedqty", "shipped", "dispatchedqty", "dispatched", "invoicedqty", "soldqty"],
    status: ["status", "orderstatus", "state", "completed"],
    stage_yarn: ["yarn", "yarnstatus", "fabric", "purchaseyarn"], stage_dyeing: ["dyeing", "dyeingstatus", "dye"],
    stage_weaving: ["weaving", "weavingstatus", "tufting", "knitting"], stage_stitching: ["stitching", "stitchingstatus"],
    stage_latexing: ["latexing", "latex", "latexstatus"], stage_packing: ["packing", "packingstatus", "finishing"]
  };
  var nz = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
  function suggest(field, names, used) {
    var h = HINTS[field] || [], best = "", score = 0;
    names.forEach(function (n) {
      if (used[n]) return;
      var a = nz(n.split(".").pop()), full = nz(n), s = 0;
      h.forEach(function (w, i) { if (a === w || full === w) s = Math.max(s, 100 - i); else if (w.length >= 5 && (a.indexOf(w) !== -1)) s = Math.max(s, 40 - i); });
      if (s > score) { score = s; best = n; }
    });
    return best;
  }
  var CSS = '<style id="rcerpCss">' +
    '.rcerp{--e-card:var(--card,#fff);--e-ink:var(--ink,#1C1B19);--e-sub:var(--sub,#5B5E66);--e-line:var(--line,#E7E2D9);--e-bg:var(--bg,#FAF8F5);--e-brand:var(--brand,#ff5a0a);color:var(--e-ink);font-size:14px}' +
    '.rcerp .e-box{background:var(--e-card);border:1px solid var(--e-line);border-radius:14px;padding:14px 16px;margin-bottom:12px}' +
    '.rcerp h4{margin:0 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--e-sub)}' +
    '.rcerp .e-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px 12px}' +
    '.rcerp label.e-f{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:700;color:var(--e-sub);text-transform:none;letter-spacing:0;margin:0}' +
    '.rcerp input,.rcerp select,.rcerp textarea{font:inherit;font-size:13.5px;padding:8px 10px;border:1px solid var(--e-line);border-radius:8px;background:var(--e-bg);color:var(--e-ink);width:100%;box-sizing:border-box}' +
    '.rcerp textarea{font-family:ui-monospace,Consolas,monospace;font-size:12.5px;min-height:58px}' +
    '.rcerp .e-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center}' +
    '.rcerp button.e-b{appearance:none;border:1px solid var(--e-line);background:var(--e-card);color:var(--e-ink);border-radius:10px;padding:9px 14px;font:700 13px/1.2 inherit;cursor:pointer}' +
    '.rcerp button.e-b.pri{background:var(--e-brand);border-color:var(--e-brand);color:#fff}.rcerp button.e-b[disabled]{opacity:.5;cursor:default}' +
    '.rcerp .e-saved{display:flex;gap:8px;align-items:center;font-weight:700;color:#178a49}' +
    '.rcerp .e-warn{background:color-mix(in srgb,#d97706 14%,transparent);border:1px solid color-mix(in srgb,#d97706 40%,transparent);border-radius:10px;padding:9px 12px;font-size:13px;margin-bottom:10px}' +
    '.rcerp .e-ok{color:#178a49;font-weight:700}.rcerp .e-bad{color:#dc2626;font-weight:700}.rcerp .e-mut{color:var(--e-sub);font-size:12.5px}' +
    '.rcerp .e-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.rcerp .e-chip{border:1px solid var(--e-line);border-radius:999px;padding:3px 9px;font-size:12px;font-family:ui-monospace,Consolas,monospace;background:var(--e-bg)}' +
    '.rcerp .e-scroll{overflow:auto;max-height:280px;border:1px solid var(--e-line);border-radius:10px}' +
    '.rcerp table{width:100%;border-collapse:collapse;font-size:12.5px}.rcerp th{text-align:left;color:var(--e-sub);font-size:11px;text-transform:uppercase;letter-spacing:.05em;padding:7px 8px;border-bottom:1px solid var(--e-line);position:sticky;top:0;background:var(--e-card)}' +
    '.rcerp td{padding:6px 8px;border-bottom:1px solid var(--e-line);vertical-align:top}' +
    '.rcerp .e-map{display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:6px 12px;align-items:center}' +
    '.rcerp .e-src{display:flex;gap:16px;flex-wrap:wrap}.rcerp .e-src label{display:flex;gap:8px;align-items:center;font-weight:700;cursor:pointer}.rcerp .e-src input{width:18px;height:18px;accent-color:var(--e-brand)}' +
    '</style>';
  function mount(el, auth) {
    if (!document.getElementById("rcerpCss")) document.head.insertAdjacentHTML("beforeend", CSS);
    el.innerHTML = '<div class="rcerp"><div class="e-mut">Loading ERP connection…</div></div>';
    var root = el.firstChild, D = null, C = null, T = null, NEW = {}, buyers = [];
    function load() {
      call(auth, "boErpGet").then(function (d) { D = d; C = JSON.parse(JSON.stringify(d.config)); NEW = {}; draw(); })
        .catch(function (e) { root.innerHTML = '<div class="e-warn">' + esc(e.message) + "</div>"; });
      if (!buyers.length) call(auth, "boWeeklyGet").then(function (w) { buyers = w.buyers || []; var s = root.querySelector("#eCmpB"); if (s) fillBuyers(s); }).catch(function () {});
    }
    function fillBuyers(s) { s.innerHTML = '<option value="">Pick a buyer…</option>' + buyers.map(function (b) { return '<option value="' + esc(b.code) + '">' + esc(b.code + (b.name ? " · " + b.name : "")) + "</option>"; }).join(""); }
    function secretField(kind, label) {
      var saved = C.secret_saved && C.secret_saved[kind];
      if (saved && NEW[kind] === undefined) return '<label class="e-f">' + label + '<span class="e-saved">•••• saved <button type="button" class="e-b" data-replace="' + kind + '">Replace</button></span></label>';
      return '<label class="e-f">' + label + '<input type="password" autocomplete="new-password" data-secret="' + kind + '" value="" placeholder="' + (saved ? "Type the new one" : "Paste it here") + '"></label>';
    }
    function draw() {
      var c = C, names = (T && T.fields) || [];
      Object.keys(c.mapping || {}).forEach(function (k) { if (c.mapping[k] && names.indexOf(c.mapping[k]) === -1) names = names.concat([c.mapping[k]]); });
      var opt = function (cur) { return '<option value="">— not used —</option>' + names.map(function (n) { return '<option' + (n === cur ? " selected" : "") + ">" + esc(n) + "</option>"; }).join(""); };
      var lastLog = (D.log || [])[0];
      root.innerHTML =
        (c.last_error ? '<div class="e-warn">⚠ Last sync failed: ' + esc(c.last_error) + (c.last_ok_at ? "<br>The dashboard keeps the last good data from " + esc(when(c.last_ok_at)) + "." : "") + "</div>" : "") +
        '<div class="e-box"><h4>Status</h4><div>Order data source: <b>' + (c.source === "erp" ? "ERP" : "Google Sheets") + "</b> · last good sync: <b>" + esc(when(c.last_ok_at)) + "</b> · ERP rows now: <b>" + (D.rows_now || 0) + "</b>" +
          (lastLog ? ' · last run <span class="' + (lastLog.ok ? "e-ok" : "e-bad") + '">' + (lastLog.ok ? "OK" : "failed") + "</span> " + esc(when(lastLog.at)) : "") + "</div>" +
          '<div class="e-btns"><button type="button" class="e-b pri" id="eSync">⟳ Sync now</button><span class="e-mut">Runs by itself every ' + c.interval_min + " min once the URL and the mapping are saved.</span></div><div id=\"eSyncOut\" class=\"e-mut\" role=\"status\"></div></div>" +
        '<div class="e-box"><h4>1 · Connection</h4><div class="e-grid">' +
          '<label class="e-f" style="grid-column:1/-1">API URL<input id="eUrl" value="' + esc(c.url || "") + '" placeholder="https://erp.example.com/api/orders" inputmode="url"></label>' +
          '<label class="e-f">Method<select id="eMethod"><option' + (c.method === "GET" ? " selected" : "") + ">GET</option><option" + (c.method === "POST" ? " selected" : "") + ">POST</option></select></label>" +
          '<label class="e-f">Sign-in<select id="eAuth">' + [["none", "None"], ["header", "API key in a header"], ["bearer", "Bearer token"], ["basic", "Basic (user + password)"]].map(function (a) { return '<option value="' + a[0] + '"' + (c.auth_type === a[0] ? " selected" : "") + ">" + a[1] + "</option>"; }).join("") + "</select></label>" +
          (c.auth_type === "header" ? '<label class="e-f">Header name<input id="eHdr" value="' + esc(c.header_name || "") + '" placeholder="X-API-Key"></label>' + secretField("key", "API key") : "") +
          (c.auth_type === "bearer" ? secretField("token", "Bearer token") : "") +
          (c.auth_type === "basic" ? '<label class="e-f">User<input id="eUser" value="' + esc(c.basic_user || "") + '" autocomplete="off"></label>' + secretField("pass", "Password") : "") +
          '<label class="e-f" style="grid-column:1/-1">Request ' + (c.method === "POST" ? "body" : "params") + ' (JSON, optional)<textarea id="eParams" placeholder=\'{"status":"open"}\'>' + esc(c.params && Object.keys(c.params).length ? JSON.stringify(c.params, null, 1) : "") + "</textarea></label>" +
          '<label class="e-f">Paging<select id="ePaging">' + [["none", "None (one answer)"], ["page", "page + per_page"], ["next", "Next-page link"]].map(function (a) { return '<option value="' + a[0] + '"' + (c.paging === a[0] ? " selected" : "") + ">" + a[1] + "</option>"; }).join("") + "</select></label>" +
          (c.paging === "page" ? '<label class="e-f">Page param<input id="ePageP" value="' + esc(c.page_param || "page") + '"></label><label class="e-f">Per-page param<input id="ePerP" value="' + esc(c.per_page_param || "per_page") + '"></label><label class="e-f">Rows per page<input id="ePer" type="number" min="1" max="5000" value="' + (c.per_page || 100) + '"></label>' : "") +
          (c.paging === "next" ? '<label class="e-f">Where the next link is<input id="eNext" value="' + esc(c.next_path || "") + '" placeholder="links.next"></label>' : "") +
          '<label class="e-f">Where the rows are<input id="eRows" value="' + esc(c.rows_path || "") + '" placeholder="data.orders (empty = find it)"></label>' +
          '<label class="e-f">Sync every<select id="eInt">' + [5, 15, 30, 60].map(function (m) { return "<option" + (c.interval_min === m ? " selected" : "") + ' value="' + m + '">' + m + " min</option>"; }).join("") + "</select></label>" +
        '</div><div class="e-btns"><button type="button" class="e-b" id="eTest">🔍 Test connection</button><button type="button" class="e-b pri" id="eSave">💾 Save</button><span id="eMsg" class="e-mut" role="status"></span></div><div id="eTestOut"></div></div>' +
        '<div class="e-box"><h4>2 · Field mapping</h4>' + (names.length ? '<p class="e-mut" style="margin:0 0 8px">Pick which ERP field fills each of our fields. * = needed for sync.</p><div class="e-map">' +
          D.fields.map(function (f) { return '<label for="eM_' + f[0] + '" style="font-weight:700;font-size:13px;margin:0;text-transform:none;letter-spacing:0">' + esc(f[1]) + '</label><select id="eM_' + f[0] + '" data-map="' + f[0] + '">' + opt((c.mapping || {})[f[0]]) + "</select>"; }).join("") +
          '</div><div class="e-btns"><button type="button" class="e-b" id="eAuto">✨ Auto-suggest</button><button type="button" class="e-b pri" id="eSaveMap">💾 Save mapping</button></div>'
          : '<p class="e-mut" style="margin:0">Press <b>Test connection</b> first - the ERP field names appear here.</p>') + "</div>" +
        '<div class="e-box"><h4>3 · Order data source</h4><div class="e-src"><label><input type="radio" name="eSrc" value="sheets"' + (c.source !== "erp" ? " checked" : "") + "> Google Sheets (as today)</label>" +
          '<label><input type="radio" name="eSrc" value="erp"' + (c.source === "erp" ? " checked" : "") + (c.last_ok_at ? "" : " disabled") + "> ERP" + (c.last_ok_at ? "" : " <span class=\"e-mut\">(after a good sync)</span>") + "</label></div>" +
          '<p class="e-mut">ERP mode feeds the dashboard, the buyer portal and the buyer logins from the ERP rows, with the same open-order rules. Compare a buyer first:</p>' +
          '<div class="e-btns"><select id="eCmpB" style="max-width:320px"></select><button type="button" class="e-b" id="eCmp">⚖ Compare Sheets vs ERP</button><button type="button" class="e-b pri" id="eSrcSave">Save source</button></div><div id="eCmpOut"></div></div>' +
        '<div class="e-box"><h4>Sync log</h4>' + ((D.log || []).length ? '<div class="e-scroll"><table><thead><tr><th>When</th><th>By</th><th>Result</th><th>Pages</th><th>Rows</th><th>Saved</th><th>Removed</th><th>Time</th></tr></thead><tbody>' +
          D.log.map(function (l) { return "<tr><td>" + esc(when(l.at)) + "</td><td>" + esc(l.by || "") + "</td><td>" + (l.ok ? '<span class="e-ok">OK</span>' : '<span class="e-bad">Failed</span><div class="e-mut">' + esc(l.error || "") + "</div>") + "</td><td>" + (l.pages == null ? "" : l.pages) + "</td><td>" + (l.fetched == null ? "" : l.fetched) + "</td><td>" + (l.upserted == null ? "" : l.upserted) + "</td><td>" + (l.removed == null ? "" : l.removed) + "</td><td>" + (l.ms ? (l.ms / 1000).toFixed(1) + " s" : "") + "</td></tr>"; }).join("") +
          "</tbody></table></div>" : '<p class="e-mut" style="margin:0">No sync yet.</p>') + "</div>";
      if (T) drawTest();
      fillBuyers(root.querySelector("#eCmpB"));
      wire();
    }
    function readForm() {
      var g = function (id) { var e = root.querySelector("#" + id); return e ? e.value : undefined; };
      var c = C;
      ["url:eUrl", "method:eMethod", "auth_type:eAuth", "header_name:eHdr", "basic_user:eUser", "paging:ePaging", "page_param:ePageP", "per_page_param:ePerP", "next_path:eNext", "rows_path:eRows"].forEach(function (p) { var a = p.split(":"), v = g(a[1]); if (v !== undefined) c[a[0]] = v.trim(); });
      if (g("ePer") !== undefined) c.per_page = Number(g("ePer")) || 100;
      if (g("eInt") !== undefined) c.interval_min = Number(g("eInt"));
      if (g("eParams") !== undefined) c.params = g("eParams").trim();
      root.querySelectorAll("[data-map]").forEach(function (s) { c.mapping = c.mapping || {}; c.mapping[s.dataset.map] = s.value; });
      root.querySelectorAll("[data-secret]").forEach(function (i) { if (i.value.trim()) NEW[i.dataset.secret] = i.value.trim(); });
    }
    function body() {
      var c = JSON.parse(JSON.stringify(C)); delete c.secret_saved; delete c.last_error; delete c.last_ok_at; delete c.last_sync_at; delete c.last_rows; delete c.updated_at; delete c.updated_by; delete c.id;
      var sec = {}; ["key", "token", "pass"].forEach(function (k) { if (NEW[k]) sec[k] = NEW[k]; });
      return { config: c, secret: sec };
    }
    function msg(t, bad) { var m = root.querySelector("#eMsg"); if (m) { m.textContent = t; m.className = bad ? "e-bad" : "e-mut"; } }
    function save(what) {
      readForm();
      return call(auth, "boErpSave", body()).then(function (d) { C = JSON.parse(JSON.stringify(d.config)); NEW = {}; D.config = d.config; draw(); msg((what || "Saved") + " ✓"); })
        .catch(function (e) { msg(e.message, true); throw e; });
    }
    function drawTest() {
      var o = root.querySelector("#eTestOut"); if (!o || !T) return;
      if (T.error) { o.innerHTML = '<div class="e-warn" style="margin-top:10px">✗ ' + (T.status ? "HTTP " + T.status + " · " : "") + esc(T.error) + "</div>"; return; }
      var cols = (T.fields || []).slice(0, 12);
      o.innerHTML = '<div style="margin-top:10px"><span class="e-ok">✓ Connected</span> · HTTP ' + T.status + " · " + T.ms + " ms · <b>" + T.rows_on_page + "</b> rows on the first page" +
        (T.rows_path ? ' · rows at <code>' + esc(T.rows_path) + "</code>" + (!C.rows_path ? ' <button type="button" class="e-b" id="eUsePath">Use this</button>' : "") : "") +
        (T.next_link ? '<div class="e-mut">Next link found: ' + esc(T.next_link) + "</div>" : "") +
        '<div class="e-mut" style="margin-top:6px">Field names (' + (T.fields || []).length + "):</div><div class=\"e-chips\">" + (T.fields || []).map(function (f) { return '<span class="e-chip">' + esc(f) + "</span>"; }).join("") + "</div>" +
        '<div class="e-mut">First 3 rows:</div><div class="e-scroll"><table><thead><tr>' + cols.map(function (k) { return "<th>" + esc(k) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        (T.sample || []).map(function (r) { return "<tr>" + cols.map(function (k) { var v = k.split(".").reduce(function (a, p) { return a == null ? a : a[p]; }, r); return "<td>" + esc(v == null ? "" : (typeof v === "object" ? JSON.stringify(v) : v)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div></div>";
      var u = o.querySelector("#eUsePath"); if (u) u.onclick = function () { root.querySelector("#eRows").value = T.rows_path; msg("Press Save to keep it."); };
    }
    function wire() {
      var q = function (id) { return root.querySelector("#" + id); };
      ["eAuth", "ePaging", "eMethod"].forEach(function (id) { q(id).onchange = function () { readForm(); draw(); }; });
      root.querySelectorAll("[data-replace]").forEach(function (b) { b.onclick = function () { readForm(); NEW[b.dataset.replace] = ""; draw(); var i = root.querySelector('[data-secret="' + b.dataset.replace + '"]'); if (i) i.focus(); }; });
      q("eSave").onclick = function () { save("Saved").catch(function () {}); };
      q("eTest").onclick = function () {
        readForm(); var b = q("eTest"); b.disabled = true; b.textContent = "Testing…";
        call(auth, "boErpTest", body()).then(function (d) { T = d; draw(); }).catch(function (e) { T = { error: e.message }; draw(); });
      };
      if (q("eAuto")) q("eAuto").onclick = function () {
        var names = (T && T.fields) || [], used = {}, n = 0;
        root.querySelectorAll("[data-map]").forEach(function (s) { if (s.value) used[s.value] = 1; });
        root.querySelectorAll("[data-map]").forEach(function (s) { if (s.value) return; var b = suggest(s.dataset.map, names, used); if (b) { s.value = b; used[b] = 1; n++; } });
        msg(n ? n + " field(s) suggested - check them, then Save mapping." : (names.length ? "Nothing more to suggest." : "Test connection first."));
      };
      if (q("eSaveMap")) q("eSaveMap").onclick = function () { readForm(); if (!C.mapping.buyer_code || !C.mapping.so_no) { msg("Map at least Buyer code and SO / IO no.", true); return; } save("Mapping saved").catch(function () {}); };
      q("eSync").onclick = function () {
        var b = q("eSync"), out = q("eSyncOut"); b.disabled = true; b.textContent = "Syncing…"; out.textContent = "Reading every page from the ERP - this can take up to 2 minutes.";
        call(auth, "boErpSyncNow").then(function (r) { out.innerHTML = r.ok ? '<span class="e-ok">✓ Synced</span> ' + r.fetched + " rows from " + r.pages + " page(s) · " + r.upserted + " saved · " + r.removed + " marked removed" + (r.skipped ? " · " + r.skipped + " skipped (no buyer code / SO no.)" : "") : '<span class="e-bad">✗ ' + esc(r.error) + "</span> - the last good data was kept."; setTimeout(load, 1500); })
          .catch(function (e) { out.innerHTML = '<span class="e-bad">' + esc(e.message) + "</span>"; b.disabled = false; b.textContent = "⟳ Sync now"; });
      };
      q("eSrcSave").onclick = function () {
        var v = (root.querySelector('input[name="eSrc"]:checked') || {}).value || "sheets";
        if (v === C.source) { msg("No change."); return; }
        if (v === "erp" && !confirm("Switch the Buyer Order Dashboard, buyer portal and buyer logins to the ERP data now?")) return;
        C.source = v; save(v === "erp" ? "Now reading orders from the ERP" : "Back to Google Sheets").catch(function () { C.source = v === "erp" ? "sheets" : "erp"; });
      };
      q("eCmp").onclick = function () {
        var code = q("eCmpB").value, out = q("eCmpOut"); if (!code) { out.innerHTML = '<p class="e-bad">Pick a buyer.</p>'; return; }
        out.innerHTML = '<p class="e-mut">Comparing…</p>';
        call(auth, "boErpCompare", { buyer: code }).then(function (r) {
          out.innerHTML = '<p style="margin:8px 0">Sheets: <b>' + r.sheet.lines + "</b> open lines, qty <b>" + r.sheet.qty + "</b> · ERP: <b>" + r.erp.lines + "</b> open lines, qty <b>" + r.erp.qty + "</b> · POs matching: <b>" + r.matching + " of " + r.rows.length + "</b></p>" +
            (r.rows.length ? '<div class="e-scroll"><table><thead><tr><th>Buyer PO</th><th>Sheets lines / qty</th><th>ERP lines / qty</th><th></th></tr></thead><tbody>' + r.rows.map(function (x) {
              var s = x.sheet ? x.sheet.lines + " / " + x.sheet.qty : "—", e = x.erp ? x.erp.lines + " / " + x.erp.qty : "—";
              return "<tr><td>" + esc(x.po) + "</td><td>" + s + "</td><td>" + e + "</td><td>" + (x.same ? '<span class="e-ok">same</span>' : '<span class="e-bad">' + (!x.sheet ? "only in ERP" : !x.erp ? "only in Sheets" : "differs") + "</span>") + "</td></tr>";
            }).join("") + "</tbody></table></div>" : '<p class="e-mut">No open orders in either.</p>');
        }).catch(function (e) { out.innerHTML = '<p class="e-bad">' + esc(e.message) + "</p>"; });
      };
    }
    load();
  }
  return { mount: mount, _suggest: suggest };
})();
