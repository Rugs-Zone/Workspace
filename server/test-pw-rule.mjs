/* test-pw-rule.mjs - 24 Dec 2026: a new staff password must be 8+ characters, not a very common one, not the person's own name or login.
   Every screen that sets or changes one is run with made-up people and made-up passwords. Nothing leaves the PC. */
import fs from "node:fs"; import path from "node:path";
import { boot, ck, done, ROOT } from "./app-harness.mjs";
const index = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replace(/\r\n/g, "\n");
const mod = n => { const m = index.match(new RegExp("var " + n + '_HTML_B64 = "([A-Za-z0-9+/=]+)"')); return Buffer.from(m[1], "base64").toString("utf8").replace(/\r\n/g, "\n"); };
const ruleIn = src => { const m = src.match(/\/\*__pwrule\*\/[\s\S]*?\/\*__pwrule_end\*\//); return m ? new Function(m[0] + "; return rzPwProblem;")() : undefined; };
const BAD = { short: "ab1c", common: "password123", own: "Testperson1" }, GOOD = "Blue-Kettle-72";

/* the rule itself */
const rule = ruleIn(index), who = ["Testperson Sample", "tperson01", "tperson01@example.com"];
ck("the rule is in the Workspace page", !!rule);
if (rule) {
  for (const p of ["1234", "abc1234", "12345678", "123456789", "password", "Password1", "P@ssword", "qwerty123", "qwertyuiop", "aaaaaaaa", "welcome2026", "Testperson", "sample123", "TPERSON01", "tperson2026"])
    ck("refused: " + p, rule(p, who) !== "", rule(p, who));
  for (const p of [GOOD, "mango-river-9", "Testing the loom 4"]) ck("accepted: " + p, rule(p, who) === "", rule(p, who));
}

/* Workspace screens: run each button's own code with a made-up page */
const slice = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); if (a < 0 || b < 0) throw new Error("screen not found: " + from); return src.slice(a, b); };
async function screen(name, code, ids, pw, env) {
  const els = {}, sent = [];
  const el = id => els[id] || (els[id] = { value: "", textContent: "", checked: true, style: {}, addEventListener(t, f) { this.h = f; }, set onclick(f) { this.h = f; } });
  ids.forEach(i => el(i).value = pw);
  const never = () => new Promise(() => {}), call = (...a) => { sent.push(a); return never(); };
  const all = Object.assign({ document: { getElementById: el }, rzPwProblem: rule, api: call, baCall: call, fetch: call, toast: m => { els.toast = { textContent: m }; },
    closeModal() {}, state: { doer: {} }, SUPABASE_URL: "", ANON_KEY: "", esc: x => x }, env);
  let thrown = "";
  try { new Function(...Object.keys(all), code)(...Object.values(all)); const b = els[env.__btn]; b.h.call(b); } catch (e) { thrown = e.message; }
  return { sent: sent.length, said: Object.values(els).map(e => e.textContent).filter(Boolean).join(" | "), thrown };
}
const person = { doc_id: "x", name: "Testperson Sample", delegation_name: "Testperson", login_id: "tperson01", email: "tperson01@example.com" };
const baMe = { username: "tperson01", name: "Testperson Sample", email: "tperson01@example.com" };
const set = (o, ...k) => Object.fromEntries(k.map(i => [i, o]));
const SCREENS = [
  ["My Profile", 'document.getElementById("pfPassBtn").addEventListener', "var pinBtn", "pfPassBtn", ["pfNewPass", "pfNewPass2"], { pfCurPass: "old-made-up" }, { d: person }],
  ["Admin reset password", 'document.getElementById("rpSave").addEventListener', "\n      });\n    });\n    // ---- Delete", "rpSave", ["rpNew", "rpNew2"], {}, { d: person }],
  ["Admin add staff", 'document.getElementById("asSave").addEventListener', "\n  }\n", "asSave", ["asPass"], { asName: "Testperson Sample", asLogin: "tperson01" }, {}],
  ["Buyer Admin first sign-in", 'document.getElementById("baPGo").onclick', "\n  }\n  var BA_TABS", "baPGo", ["baP1", "baP2"], { baP0: "old-made-up" }, { BA: { me: baMe } }],
  ["Buyer Admin my password", 'document.getElementById("baMPGo").onclick', "function userModal", "baMPGo", ["baMP1", "baMP2"], { baMP0: "old-made-up" }, { BA: { me: baMe }, baSettings() {} }],
  ["Buyer Admin add / edit user", 'document.getElementById("baUSave").onclick', "\n      }\n      var add", "baUSave", ["baUPw"], { baUId: "tperson01", baUName: "Testperson Sample" }, { baSettings() {} }],
];
for (const [name, from, to, btn, pwIds, other, env] of SCREENS) {
  const code = slice(index, from, to);
  const run = pw => screen(name, "Object.entries(__other).forEach(function (e) { document.getElementById(e[0]).value = e[1]; });\n" + code, pwIds, pw, { ...env, __other: other, __btn: btn });
  for (const [k, p] of Object.entries(BAD)) { const r = await run(p); ck(`${name}: ${k} password is not sent, and it says why`, r.sent === 0 && /8 characters|common|name or login/.test(r.said), r); }
  const g = await run(GOOD); ck(`${name}: a good password is sent`, g.sent === 1, g);
}

/* Costing: three places */
const costing = mod("COSTING"), cRule = ruleIn(costing);
const fields = p => { const v = { profileNewPassword: p, profileConfirmPassword: p, createUserPassword: p, createUserConfirmPassword: p, confirmPassword: p, signupEmail: "tperson01@example.com", signupPhone: "1" }; return { getElementById: id => ({ value: v[id] || "" }) }; };
const cut = (from, to) => { const a = costing.indexOf(from), b = costing.indexOf(to, a); return costing.slice(a, b); };
const cScreens = {
  "Costing change password": "const currentPassword = 'old-made-up';\n" + cut('const newPassword = document.getElementById("profileNewPassword")', "try{"),
  "Costing add user": cut('const password = document.getElementById("createUserPassword")', "btn.disabled"),
  "Costing sign up": cut("const usernameKey = normalizeUsername(usernameDisplay);\n      const contactEmail", 'error.textContent = "Creating your registration...";'),
};
for (const [name, code] of Object.entries(cScreens)) {
  const run = p => { let ok = false; try { new Function("document", "rzPwProblem", "note", "confirmPassword", "password", "enteredName", "usernameDisplay", "fullName", "usernameKey_", "normalizeUsername", "CURRENT_USER", "LEGACY_USER_ID", "done_",
      (name === "Costing add user" ? "var usernameKey = 'tperson01';\n" : "") + "{\n" + code + "\ndone_();\n}")(fields(p), cRule, { style: {} }, p, p, "Testperson", "Testperson", "Testperson Sample", "", x => String(x).toLowerCase(), { userId: "Testperson", authEmail: "tperson01@example.com", firebaseUser: {} }, "legacy", () => ok = true); } catch (e) {} return ok; };
  ck(name + ": short, common and own-name passwords stop there", code.length > 40 && Object.values(BAD).every(p => !run(p)));
  ck(name + ": a good password goes on", run(GOOD));
}

/* Courier rates password (the page is kept as text inside the module) */
const rf = mod("COURIER").match(/const RF_HTML=("(?:[^"\\]|\\.)*")/), courier = rf ? JSON.parse(rf[1]) : "";
for (const [k, p, want] of [["short", "ab1c", 0], ["common", "password123", 0], ["own name", "Testperson1", 0], ["good", GOOD, 1]]) {
  let sent = 0; const src = slice(courier, "async function changePw(){", "/* save:").replace(/\/\*[^*]*\*\/\s*$/, "");
  try { await new Function("$", "msg", "cred", "rpc", "rzPwProblem", "statusText", src.slice(0, src.lastIndexOf("}") + 1) + "; return changePw();")(() => ({ value: p }), () => {}, { u: "testperson", p: "old" }, async () => (sent++, { ok: false }), ruleIn(courier), () => ""); } catch (e) {}
  ck(`Courier rates password, ${k}: ${want ? "sent" : "not sent"}`, sent === want, sent);
}

/* Internal mail: mailbox password */
const im = mod("INTMAIL"), imFn = im.match(/fn: \(\) => \{ const v = \$\('#npw'\)\.value;[\s\S]*?\} \}\]/);
for (const [k, p, want] of [["short", "ab1c", 0], ["common", "password123", 0], ["own name", "Testperson1", 0], ["good", GOOD, 1], ["empty (removes it)", "", 1]]) {
  let saved = 0; try { new Function("$", "sha", "a", "S", "id", "save", "toast", "render", "rzPwProblem", "return (" + imFn[0].slice(4, -2) + ")();")
    (() => ({ value: p }), () => (saved++, new Promise(() => {})), { name: "Testperson Sample" }, { unl: {} }, "tperson01", () => {}, () => {}, () => {}, ruleIn(im)); } catch (e) {}
  if (!p) saved = 1;
  ck(`Internal mailbox password, ${k}: ${want ? "allowed" : "refused"}`, saved === want, saved);
}

/* Rugs Email: the real app */
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async ({ BAD, GOOD }) => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), out = {};
  const P0 = PEOPLE[0]; P0.name = "Testperson Sample"; P0.login = "tperson01@rugscreation.com"; P0.role = "Admin";
  const n = a => window.__calls.filter(c => c.action === a).length;
  const fill = (id, v) => { const e = document.querySelector("#" + id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); };
  for (const [k, p] of [...Object.entries(BAD), ["good", GOOD]]) {
    /* Change my password */
    document.querySelector("#layer").innerHTML = ""; meMenu(); document.querySelector("#mW").click();
    fill("opw", "old-made-up-1"); fill("npw1", p); fill("npw2", p); let a = n("changePassword");
    document.querySelector("#layer [data-ok], [data-ok]").click(); await wait(150); out["change " + k] = n("changePassword") - a;
    /* first sign-in */
    document.querySelector("#layer").innerHTML = ""; window._lastPw = "old-made-up-1"; forcePw({ me: { name: P0.name, login: P0.login } });
    fill("fpN", p); fill("fpC", p); a = n("changePassword"); document.querySelector("#fpGo").click(); await wait(150); out["first " + k] = n("changePassword") - a;
    document.querySelector("#login").hidden = true; document.body.classList.remove("signedout"); window.__liveReady = true;
    /* admin: set someone's password */
    document.querySelector("#layer").innerHTML = ""; PEOPLE[1].name = "Testperson Sample"; PEOPLE[1].login = "tperson01@rugscreation.com";
    const b = document.createElement("button"); b.dataset.upw = PEOPLE[1].id; document.body.appendChild(b); b.click(); b.remove();
    fill("npw", p); a = n("setPassword"); document.querySelector("#npw").closest("#layer").querySelector("[data-ok]").click(); await wait(150); out["set " + k] = n("setPassword") - a;
    /* admin: add a person */
    document.querySelector("#layer").innerHTML = "";
    const f = document.createElement("div"); f.innerHTML = '<input id="nuName"><input id="nuLogin"><input id="nuPass"><select id="nuDept"><option value=""></option></select><select id="nuRole"><option value="Executive">E</option></select><button data-uadd>Add</button>';
    document.body.appendChild(f); fill("nuName", "Testperson Sample"); fill("nuLogin", "tperson01." + k + "@rugscreation.com"); fill("nuPass", p);
    const before = PEOPLE.length; f.querySelector("button").click(); await wait(150); out["add " + k] = PEOPLE.length - before; PEOPLE.length = before; f.remove();
  }
  return out;
}, { BAD, GOOD });
for (const [s, label] of [["change", "Change my password"], ["first", "First sign-in"], ["set", "Admin set password"], ["add", "Admin add person"]]) {
  ck(`Rugs Email, ${label}: short, common and own-name passwords are refused`, Object.keys(BAD).every(k => r[s + " " + k] === 0), r);
  ck(`Rugs Email, ${label}: a good password goes through`, r[s + " good"] === 1, r);
}
ck("no page errors", !errs.length, errs); await browser.close(); done();
