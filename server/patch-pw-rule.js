// 24 Dec 2026: every screen that sets or changes a staff password uses one rule (server/pw-rule.js). Sign-in is not touched.
// node server/mailapp-b64.js decode && node server/patch-pw-rule.js && node server/mailapp-b64.js encode
const fs = require("fs"), B = "2026-12-24-16";
const RULE = fs.readFileSync(__dirname + "/pw-rule.js", "utf8").replace(/\r\n/g, "\n").trim();
const rep = (s, a, b, times = 1) => { const n = s.split(a).length - 1; if (n !== times) throw new Error(`found ${n}, wanted ${times}: ${a.slice(0, 80)}`); return s.split(a).join(b); };
const after = (s, a, add, times) => rep(s, a, a + add, times);
const script = (s, eol) => { const i = s.indexOf("<script"); if (i < 0) throw new Error("no script tag"); return s.slice(0, i) + "<script>\n".replace(/\n/g, eol) + RULE.replace(/\n/g, eol) + eol + "</script>" + eol + s.slice(i); };
const chk = (pw, who, show) => ` var weak = rzPwProblem(${pw}, ${who}); if (weak) { ${show} }`;

let s = fs.readFileSync("index.html", "utf8");
if (s.includes("__pwrule")) { console.log("already done"); process.exit(0); }
const eol = s.includes("\r\n") ? "\r\n" : "\n";
s = script(s, eol);
/* My Profile and Admin reset password */
s = rep(s, 'if (n1.length < 4) { err.textContent = "New password must be at least 4 characters."; return; }',
  chk("n1", "[d.name, d.delegation_name, d.login_id, d.email]", "err.textContent = weak; return;").trim(), 2);
s = rep(s, "New password (min 4 characters)", "New password (min 8 characters)");
/* Admin add staff */
s = after(s, 'if (!name || !login || !pass) { err.textContent = "Full name, Login ID and Password are required."; return; }',
  eol + "     " + chk("pass", '[name, login, document.getElementById("asDeleg").value, document.getElementById("asEmail").value]', "err.textContent = weak; return;"));
/* Buyer Admin: first sign-in, my password, add or edit a user */
for (const id of ["baP", "baMP"]) s = after(s, `if (document.getElementById("${id}1").value !== document.getElementById("${id}2").value) { err.textContent = "Passwords don't match."; return; }`,
  eol + "     " + chk(`document.getElementById("${id}1").value`, "BA.me ? [BA.me.username, BA.me.name, BA.me.email] : []", "err.textContent = weak; return;"));
s = rep(s, 'var b = this; b.disabled = true;' + eol + '          baCall("adminUserSave"',
  'var pw = document.getElementById("baUPw").value;   /* blank = keep the present one */' + eol +
  '          var weak = pw && rzPwProblem(pw, [document.getElementById("baUId").value, document.getElementById("baUName").value, document.getElementById("baUEmail").value]);' + eol +
  '          if (weak) { document.getElementById("baUErr").textContent = weak; return; }' + eol +
  '          var b = this; b.disabled = true;' + eol + '          baCall("adminUserSave"');

/* modules kept inside index.html */
const module_ = (name, fix) => {
  const m = s.match(new RegExp("var " + name + '_HTML_B64 = "([A-Za-z0-9+/=]+)"')); if (!m) throw new Error("no " + name);
  const t = fix(Buffer.from(m[1], "base64").toString("utf8"));
  s = rep(s, m[1], Buffer.from(t, "utf8").toString("base64"));
};
module_("COSTING", t => {
  t = script(t, "\n");
  t = rep(t, 'if (password.length < 6) throw new Error("Password must contain at least 6 characters.");', "const weak = rzPwProblem(password, [usernameDisplay, contactEmail]); if (weak) throw new Error(weak);");
  t = rep(t, 'if (password.length < 6){ note.textContent = "Password must contain at least 6 characters."; return; }', "const weak = rzPwProblem(password, [usernameDisplay, fullName]); if (weak){ note.textContent = weak; return; }");
  t = rep(t, 'if (newPassword.length < 6){ note.textContent="The new password must contain at least six characters."; return; }', "const weak = rzPwProblem(newPassword, [CURRENT_USER.userId, CURRENT_USER.authEmail]); if (weak){ note.textContent=weak; return; }");
  t = rep(t, "Password (min 6 characters)", "Password (min 8 characters)");
  t = rep(t, "The new password must contain at least six characters.", "The new password must contain at least eight characters.");
  return rep(t, 'minlength="6"', 'minlength="8"', 2);
});
module_("COURIER", t => {
  const j = x => JSON.stringify(x).slice(1, -1);   // the page is kept as text inside this module
  t = rep(t, "async function changePw(){", j(RULE + "\n  ") + "async function changePw(){");
  return rep(t, "if(n.length < 8){ msg('Use at least 8 characters.'); return; }", "const weak = rzPwProblem(n, [cred.u]); if(weak){ msg(weak); return; }");
});
module_("INTMAIL", t => rep(script(t, "\n"), "const v = $('#npw').value; ", "const v = $('#npw').value; const weak = v && rzPwProblem(v, [a.name]); if (weak) { toast(weak); return false; } "));

/* Rugs Email */
const F = ".tmp/email.html"; let e = fs.readFileSync(F, "utf8"); const ee = e.includes("\r\n") ? "\r\n" : "\n";
e = rep(e, "const genPw=", RULE.replace(/\n/g, ee) + ee + "const genPw=");
e = after(e, "{toast('Use at least 8 characters with letters and a number');return}", "const weak=rzPwProblem(a,[who(ME)?.name,who(ME)?.login]);if(weak){toast(weak);return}");
e = rep(e, "if(v.length<6){toast('At least 6 characters');return}", "const weak=rzPwProblem(v,[p.name,p.login]);if(weak){toast(weak);return}");
e = rep(e, "if(pw.length<6){toast('Password needs at least 6 characters');return}", "const weak=rzPwProblem(pw,[n,lg]);if(weak){toast(weak);return}");
e = after(e, "if(!v()){err.hidden=false;err.textContent='Check the rules below the boxes.';return}", ee + "   const weak=rzPwProblem($('#fpN').value,[b.me.name,b.me.login]);if(weak){err.hidden=false;err.textContent=weak;return}");
e = rep(e, "New password (min 6 characters)", "New password (min 8 characters)");
e = rep(e, "Password (min 6)", "Password (min 8)");
e = e.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");

fs.writeFileSync("index.html", s); fs.writeFileSync(F, e); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
