// 14 Dec 2026: Admin -> Staff -> "Reset password". Saves through the database function rz_admin_reset_password,
// which stores the same PBKDF2 "salt:100000:hash" the login (deleg-api rcPwVerify) checks, refuses anyone who is
// not a signed-in is_admin session, and logs "reset by <admin> for <user>" in deleg_password_resets (no password).
// SQL: server/sql/2026-12-14-admin-reset-password.sql
const fs=require('fs');
const MARK='__rzPwReset';
const edits=[
 ['\'<td style="text-align:center;white-space:nowrap"><button class="btn secondary staff-controls-btn" data-doc="\' + esc(d.doc_id) + \'" style="padding:6px 10px;font-size:12px" \' + (d.is_deleted ? "disabled" : "") + \'>Controls</button> \' +',
  '\'<td style="text-align:center;white-space:nowrap"><button class="btn secondary staff-controls-btn" data-doc="\' + esc(d.doc_id) + \'" style="padding:6px 10px;font-size:12px" \' + (d.is_deleted ? "disabled" : "") + \'>Controls</button> \' +\n'+
  '          (!d.is_deleted && state.doer && state.doer.is_admin ? \'<button class="btn secondary staff-pwreset-btn" data-doc="\' + esc(d.doc_id) + \'" style="padding:6px 10px;font-size:12px" title="Set a new password for this person">Reset password</button> \' : "") + /*'+MARK+'*/'],
 ['    // ---- Delete (soft) / Restore ----\n',
  '    wrap.querySelectorAll(".staff-pwreset-btn").forEach(function (b) {\n'+
  '      b.addEventListener("click", function () {\n'+
  '        var d = state.doers.find(function (x) { return x.doc_id === b.dataset.doc; });\n'+
  '        if (!d) return;\n'+
  '        openModal(\n'+
  '          "<h3>Reset password</h3>" +\n'+
  '          \'<div class="sub">For <b>\' + esc(d.delegation_name || d.name) + "</b>" + (d.login_id ? " · Login ID: " + esc(d.login_id) : "") + "</div>" +\n'+
  '          \'<div class="field"><label for="rpNew">New password</label><input id="rpNew" type="password" autocomplete="new-password" /></div>\' +\n'+
  '          \'<div class="field"><label for="rpNew2">Type it again</label><input id="rpNew2" type="password" autocomplete="new-password" /></div>\' +\n'+
  '          \'<div class="sub">Tell the person their new password. They can change it any time in My Profile.</div>\' +\n'+
  '          \'<div class="modal-err" id="rpErr" role="alert"></div>\' +\n'+
  '          \'<div class="modal-actions"><button class="btn secondary" id="rpCancel">Cancel</button><button class="btn" id="rpSave">Reset password</button></div>\'\n'+
  '        );\n'+
  '        document.getElementById("rpCancel").addEventListener("click", closeModal);\n'+
  '        document.getElementById("rpSave").addEventListener("click", function () {\n'+
  '          var err = document.getElementById("rpErr"), n1 = document.getElementById("rpNew").value.trim(), n2 = document.getElementById("rpNew2").value.trim();\n'+
  '          if (n1.length < 4) { err.textContent = "New password must be at least 4 characters."; return; }\n'+
  '          if (n1 !== n2) { err.textContent = "The two passwords don\'t match."; return; }\n'+
  '          var btn = document.getElementById("rpSave"); btn.disabled = true; btn.innerHTML = \'<span class="spinner"></span>Saving…\';\n'+
  '          fetch(SUPABASE_URL + "/rest/v1/rpc/rz_admin_reset_password", { method: "POST", headers: { "Content-Type": "application/json", "apikey": ANON_KEY, "Authorization": "Bearer " + ANON_KEY },\n'+
  '            body: JSON.stringify({ p_token: (state.doer && state.doer.session_token) || "", p_doc_id: d.doc_id, p_new: n1 }) })\n'+
  '            .then(function (r) { return r.json(); })\n'+
  '            .then(function (j) { if (!j || !j.ok) throw new Error((j && (j.error || j.message)) || "Not saved"); toast("Password reset for " + (d.delegation_name || d.name)); closeModal(); })\n'+
  '            .catch(function (e) { err.textContent = e.message; btn.disabled = false; btn.textContent = "Reset password"; });\n'+
  '        });\n'+
  '      });\n'+
  '    });\n'+
  '    // ---- Delete (soft) / Restore ----\n'],
];
let t=fs.readFileSync('index.html','utf8');
if(t.includes(MARK)){console.log('already patched');process.exit(0)}
const crlf=t.includes('\r\n');/* index.html uses Windows line ends: match and write them the same way */
for(let [a,b] of edits){if(crlf){a=a.replace(/\r?\n/g,'\r\n');b=b.replace(/\r?\n/g,'\r\n')}const n=t.split(a).length-1;if(n!==1)throw new Error('expected 1 match, found '+n+' for: '+a.slice(0,80));t=t.replace(a,()=>b)}
fs.writeFileSync('index.html',t);console.log('index.html patched');
