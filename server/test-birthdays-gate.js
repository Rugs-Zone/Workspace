/* test-birthdays-gate.js - 30 Nov 2026
 *
 * "module is not showing": this runs the gate EXACTLY as it ships - wsRole() and
 * canSeeBirthdays() are cut out of index.html itself, not retyped - and asks it about
 * every kind of person, so we know who the tile is drawn for and who it is not.
 *
 * Run:  node server/test-birthdays-gate.js
 */
const fs = require("fs");
const path = require("path");
const S = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };

function cut(startsWith, why) {
  const i = S.indexOf(startsWith);
  if (i < 0) throw new Error("not found in index.html: " + why);
  /* take whole lines up to the line that closes the function at the same indent */
  const lines = S.slice(i).split("\n");
  const out = [lines[0]];
  for (let k = 1; k < lines.length; k++) { out.push(lines[k]); if (/^  \}/.test(lines[k])) break; }
  return out.join("\n");
}

const wsRoleSrc = cut("  function wsRole(d) {", "wsRole");
const gateSrc = cut("  function canSeeBirthdays() {", "canSeeBirthdays");
const rolesSrc = S.match(/var WS_ROLES = \[[^\]]*\];/)[0];

const state = { doer: null, demo: false };
const run = new Function("state", rolesSrc + "\n" + wsRoleSrc + "\n" + gateSrc + "\nreturn canSeeBirthdays();");
const ask = (doer, demo) => { state.doer = doer; state.demo = !!demo; return run(state); };

console.log("=== the shipped gate, asked about every kind of person ===");
ck("nobody signed in -> no tile", ask(null), false);
ck("is_admin -> tile", ask({ name: "A", is_admin: true }), true);
ck('role "admin" with no is_admin -> tile', ask({ name: "B", role: "admin" }), true);
ck('role "super_admin" (Developer) -> tile', ask({ name: "C", role: "super_admin" }), true);
ck('role "manager" -> no tile', ask({ name: "D", role: "manager" }), false);
ck('role "employee" -> no tile', ask({ name: "E", role: "employee" }), false);
ck("a plain person with nothing set -> no tile", ask({ name: "F" }), false);
ck("a manager who is also is_admin -> tile", ask({ name: "G", role: "manager", is_admin: true }), true);
ck("demo mode, even as admin -> no tile (same as Messaging and Server)", ask({ name: "H", is_admin: true }, true), false);
ck("an unknown role word falls back to is_admin", ask({ name: "I", role: "director" }), false);
ck("...and to admin when is_admin is set", ask({ name: "J", role: "director", is_admin: true }), true);

console.log("\n=== the six real admins in deleg_doers today (read 30 Nov) ===");
[["ANAND KUMAR", true, "super_admin"], ["Developer", true, "super_admin"], ["Gaurav - Director", true, "admin"],
 ["PRIYANSHU TOMAR", true, "admin"], ["Ritesh - Intern", true, "super_admin"], ["Vinay - Director", true, "super_admin"]]
  .forEach(([name, isAdmin, role]) => ck(name + " sees the tile", ask({ name, is_admin: isAdmin, role }), true));

console.log("\n=== the tile itself, and the grid line that pushes it in ===");
ck("the tile is in MODULE_DEFS", S.indexOf('{ key: "birthdays", icon: "🎂", name: "Birthdays", status: "live", goto: "birthdays", category: "people" }') >= 0, true);
ck("it is pushed in AFTER the visible_modules filter", S.indexOf('var modules = Array.isArray(visibleKeys)') < S.indexOf('if (canSeeBirthdays()) { var bdDef'), true);
ck("...so an admin's visible_modules list cannot hide it", S.indexOf('modules = modules.filter(function (m) { return m.key !== "birthdays"; });\n      if (canSeeBirthdays())') >= 0, true);
ck("but Modules -> Edit modules CAN still switch it off (moduleIsOff runs later)", S.indexOf('if (canSeeBirthdays()) { var bdDef') < S.indexOf('modules = modules.filter(function (m) { return !moduleIsOff(m.key); });'), true);

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
