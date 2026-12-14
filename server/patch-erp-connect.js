// 14 Dec 2026: Buyer Order Dashboard -> "🔌 Connect ERP API" (Workspace admins + "buyerorder" right) and
// Buyer Admin -> "🔌 ERP API" tab. The panel is server/erp-panel.view.js (edit it there and re-run this patch);
// the server side is server/buyer-orders-api/erp.ts. The dashboard shows "ERP data synced ..." and the last-sync
// warning when the order source is ERP. Safe to run twice.
const fs = require('fs');
const VIEW = fs.readFileSync(__dirname + '/erp-panel.view.js', 'utf8');
const START = '<script>/*__rcerp_start*/', END = '/*__rcerp_end*/</script>';
let t = fs.readFileSync('index.html', 'utf8');
const crlf = t.includes('\r\n');
const fix = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
function once(a, b, label) {
  a = fix(a); b = fix(b);
  if (t.includes(b)) return;                                   // already applied
  const n = t.split(a).length - 1;
  if (n !== 1) throw new Error(label + ': expected 1 match, found ' + n);
  t = t.replace(a, () => b);
}
// 1) the panel itself (replaced whole on every run, so view edits reach the app)
const block = START + '\n' + VIEW + '\n' + END + '\n';
if (VIEW.includes('</script')) throw new Error('view must not contain </script');
const si = t.indexOf(START);
if (si !== -1) { const ei = t.indexOf(END, si); t = t.slice(0, si) + fix(block) + t.slice(ei + END.length + (t.slice(ei + END.length).startsWith('\r\n') ? 2 : 1)); }
else once('<script>\n/* ============ Buyer auto-email control panel ============', block + '<script>\n/* ============ Buyer auto-email control panel ============', 'panel');
// 2) dashboard button (hidden unless admin / "buyerorder" right)
once('<button type="button" class="bo-btn" id="boAutoBtn">⏰ Auto email</button>',
     '<button type="button" class="bo-btn" id="boAutoBtn">⏰ Auto email</button>\n          <button type="button" class="bo-btn hidden" id="boErpBtn" title="Read live orders from the ERP instead of the Google Sheets">🔌 Connect ERP API</button>', 'button');
once('      if (window.RCWeekly) window.RCWeekly.mount(m.querySelector("#boAutoPanel"), { requester_doc_id: (state.doer || {}).doc_id });\n    });',
     '      if (window.RCWeekly) window.RCWeekly.mount(m.querySelector("#boAutoPanel"), { requester_doc_id: (state.doer || {}).doc_id });\n    });\n' +
     '    boEl("boErpBtn").addEventListener("click", function () { /*__rcerp_btn*/\n' +
     '      if (!canManageModule("buyerorder")) { toast("Only admins and people with the Buyer Order Dashboard right can connect the ERP.", true); return; }\n' +
     '      var m = boModal(\'<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px"><h3 style="margin:0">🔌 Connect ERP API</h3><button type="button" class="bo-btn" data-x>✕ Close</button></div><div id="boErpPanel"></div>\');\n' +
     '      var box = m.querySelector(".box"); box.style.maxWidth = "980px"; box.style.maxHeight = "92vh"; box.style.overflow = "auto";\n' +
     '      m.querySelector("[data-x]").onclick = function () { m.remove(); };\n' +
     '      if (window.RCErp) window.RCErp.mount(m.querySelector("#boErpPanel"), { requester_doc_id: (state.doer || {}).doc_id });\n' +
     '    });', 'button handler');
once('  function loadBuyerOrderFrame() {\n', '  function loadBuyerOrderFrame() {\n    var erpB = boEl("boErpBtn"); if (erpB) erpB.classList.toggle("hidden", !canManageModule("buyerorder")); /*__rcerp_vis*/\n', 'visibility');
// 3) dashboard: say where the data came from, and show the ERP warning
once('el.lastElementChild.textContent = bo.asOf ? "Sheet data synced "',
     'el.lastElementChild.textContent = bo.src === "erp" ? (bo.asOf ? "ERP data synced " + boAgo(bo.asOf) : "ERP data") : bo.asOf ? "Sheet data synced "', 'live label');
once('      bo.orders = d.orders || []; bo.asOf = d.as_of || bo.asOf;\n      boSetLive(); boRender();',
     '      bo.orders = d.orders || []; bo.asOf = d.as_of || bo.asOf; bo.src = d.source || "sheets";\n      boSetLive(); boRender();\n' +
     '      if (d.erp_warning) boEl("boWrap").insertAdjacentHTML("afterbegin", \'<div role="status" style="margin:0 0 10px;padding:9px 12px;border-radius:10px;background:color-mix(in srgb,#d97706 14%,transparent);font-size:13px">⚠ \' + esc(d.erp_warning) + "</div>"); /*__rcerp_warn*/', 'warning');
// 4) Buyer Admin tab
once('["autoemail", "⏰ Auto email"], ["settings", "⚙️ Settings"]];', '["autoemail", "⏰ Auto email"], ["erpapi", "🔌 ERP API"], ["settings", "⚙️ Settings"]];', 'BA tab');
once('autoemail: baAutoEmail, settings: baSettings,', 'autoemail: baAutoEmail, erpapi: baErpApi, settings: baSettings,', 'BA route');
once('  function baOrderDash() {',
     '  function baErpApi() { /*__rcerp_ba*/\n' +
     '    baBody(\'<div class="card" style="padding:18px"><h3 style="margin:0 0 4px">🔌 Connect ERP API</h3><div class="sub" style="margin-bottom:14px">Read the buyer orders live from the ERP instead of the Google Sheets. Super admins can change this.</div><div id="baErp"></div></div>\');\n' +
     '    if (window.RCErp) window.RCErp.mount(document.getElementById("baErp"), { ba_token: baTok() });\n' +
     '  }\n  function baOrderDash() {', 'BA function');
fs.writeFileSync('index.html', t);
console.log('index.html patched');
