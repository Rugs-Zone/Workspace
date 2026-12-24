/* test-fair-upgrades.mjs - 24 Dec 2026
 * Checks the server side of the Fair Costing upgrades (items 1-15) on the plain functions between FCU-PURE-START and FCU-PURE-END
 * of server/faircosting-api.index.ts, plus a few source-order checks (what sits behind the cost check, locked costing rules).
 * Run: node server/test-fair-upgrades.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { stripTypeScriptTypes } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, "faircosting-api.index.ts"), "utf8");
let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   got " + JSON.stringify(g) + " wanted " + JSON.stringify(w))); ok ? pass++ : fail++; };
const t = (n, v) => ck(n, !!v, true);
const a = SRC.indexOf("FCU-PURE-START"), b = SRC.indexOf("FCU-PURE-END"); if (a < 0 || b < 0) { console.log("  FAIL  pure block markers missing"); process.exit(1); }
const body = stripTypeScriptTypes(SRC.slice(SRC.indexOf("\n", a), b).replace(/\/\*[\s\S]*$/, ""), { mode: "strip" });
const F = new Function(body + "\nreturn { stripMoney, planFiles, syncSafe, healthLevel, minsAgo, alertStep, keepIds, CONF_ITEMS, SCAN_PUBLIC, scanShape, printSets, missingReasons };")();

// 15 - no money fields for a person without cost access
const state = { ok: true, me: { id: "x", cost: false, admin: false, steps: ["shade"] }, articles: [{ id: 1, no: "RC-1", steps: { price: { v: "yes", by: "A", amt: 12.5, cur: "USD", unit: "sqm" }, sheet: { v: "yes" } }, sheet: { yarn: [{ rate: 3 }] }, usd: 4 }], people: [{ name: "A", cost: true }], recent: [{ what: "Price: confirmed" }] };
const s2 = JSON.stringify(F.stripMoney(state));
for (const k of ["amt", "cur", "unit", "rate", "yarn", "sheet", "usd"]) t("non-cost state has no '" + k + "' field", !new RegExp('"' + k + '"').test(s2));
t("step answers and the cost yes/no flag stay", /"price":\{"v":"yes","by":"A"\}/.test(s2) && /"cost":true/.test(s2));
t("state answer is stripped when the person has no cost access", /seesCost\(me\) \? out : stripMoney\(out\)/.test(SRC));
t("money amounts are only added to steps when the person sees cost", /\.\.\.\(money && s\.amt != null \?/.test(SRC));
const costAt = SRC.indexOf('if (!seesCost(me)) err("You cannot open costings.", 403);');
for (const act of ['"sheetGet"', '"sheetSave"', '"versions"', '"versionRestore"', '"lotSummary"', '"rates"']) t("action " + act + " is behind the cost check", SRC.indexOf('a === ' + act) > costAt && costAt > 0);

// 2 - folder sync with deletions and replacements
const R = (id, no, name, state = "ok", size = 10, mtime = "t1") => ({ id, no, name, state, size, mtime });
const L = { "RC-1": { "a.jpg": { s: 10, t: "t1" }, "b.jpg": { s: 11, t: "t9" } } };
let p = F.planFiles([R(1, "RC-1", "a.jpg"), R(2, "RC-1", "b.jpg"), R(3, "RC-1", "gone.jpg"), R(4, "RC-2", "x.jpg")], L);
ck("a file that is not in the folder any more is marked removed", p.remove, [3, 4]);
ck("same name with another size or time is a change", p.changed.map((x) => x.id), [2]);
ck("nothing else is touched", [p.restore, p.fill], [[], []]);
p = F.planFiles([R(1, "RC-1", "A.JPG", "ok", null, null)], L); ck("older photos without size get it filled, not flagged as changed", [p.fill.length, p.changed.length], [1, 0]);
p = F.planFiles([R(5, "RC-1", "a.jpg", "removed")], L); ck("a removed photo that is back in the folder is restored", p.restore, [5]);
p = F.planFiles([R(6, "RC-1", "a.jpg", "old")], L); ck("older versions (history) are left alone", [p.remove, p.restore, p.changed], [[], [], []]);
ck("scan not finished = nothing changes", F.syncSafe({ complete: false }, 100, 0) !== "", true);
ck("more than half missing = nothing changes", F.syncSafe({ complete: true }, 100, 60) !== "", true);
ck("a normal scan is accepted", F.syncSafe({ complete: true }, 100, 3), "");
ck("a small gallery is not blocked by the 50% rule", F.syncSafe({ complete: true }, 10, 8), "");
t("photos are never deleted by the sync", !/from\("fc_photos"\)\.delete\(\)/.test(SRC.slice(SRC.indexOf('b.action === "syncFiles"'), SRC.indexOf('b.action !== "syncAdd"'))));
t("only photos that came from the folder can be marked removed", /eq\("by_name", "Folder sync"\)\.in\("state"/.test(SRC));
t("the replaced photo stays as history (state old)", /state: "old"/.test(SRC));

// 1 - sync health bar levels
ck("under 10 min is green", [F.healthLevel(0), F.healthLevel(9)], ["green", "green"]);
ck("10 to 15 min is yellow", [F.healthLevel(10), F.healthLevel(15)], ["yellow", "yellow"]);
ck("over 15 min or never is red", [F.healthLevel(16), F.healthLevel(null)], ["red", "red"]);

// 3 - alert once per outage
const now = Date.parse("2026-12-24T12:00:00Z"), ago = (m) => new Date(now - m * 60000).toISOString();
let s = F.alertStep("", now, ago(5), true, ago(5), true); ck("all fresh: no alert", [s.down, s.send], [false, ""]);
s = F.alertStep("", now, ago(45), true, ago(5), true); ck("Rugs Connect stale 45 min: down message", [s.down, s.send], [true, "down"]);
s = F.alertStep("down", now, ago(60), true, ago(60), true); ck("still down: no second message", [s.down, s.send], [true, ""]);
s = F.alertStep("down", now, ago(2), true, ago(2), true); ck("back up: one recovered message", [s.down, s.send], [false, "recovered"]);
s = F.alertStep("", now, ago(500), false, ago(500), false); ck("not connected and no sync: nothing to watch", s.down, false);
s = F.alertStep("", now, ago(5), true, ago(31), true); ck("folder sync stale 31 min is an outage", s.send, "down");

// 6 - newest 50 versions
ck("keeps the newest 50", F.keepIds(Array.from({ length: 53 }, (_, i) => i + 1)), [3, 2, 1]);
t("a save stores a version", /await snapshot\(r\.id, s, kind, me\)/.test(SRC));
t("restoring makes a new version and never deletes the old", /p_kind: "draft"[\s\S]{0,400}snapshot\(r\.id, s, "restore", me\)/.test(SRC) && !/fc_costing_versions"\)\.delete\(\)\.eq\("article_id"/.test(SRC));

// 5 - locked costing
t("reopening a locked price needs an admin and a written reason", /Only an admin can reopen a finalised costing/.test(SRC) && /at least 10 letters/.test(SRC));
t("the reopen reason is logged with who and why", /"Reopened after finalising", new: reopen/.test(SRC));

// 7 - needs confirmation
ck("four items wait for confirmation", F.CONF_ITEMS.map((x) => x.id), ["fx86", "oh35", "list2025", "fwdsmall"]);
t("only an admin can confirm, and it is logged", /confSet[\s\S]{0,200}Only an admin/.test(SRC) && /conf_log/.test(SRC));

// 12 - scan page: only the public fields, "-" for empty
const sh = F.scanShape({ no: "RC-1", name: "Rug", desc: "", tech: "Tufted", mat: "Wool", col: "", size: "160x230", wt: "5 kg", secret: "x" }, "u");
ck("scan shows only the allowed fields", Object.keys(sh).sort(), [...F.SCAN_PUBLIC].sort());
ck("empty fields show a dash", [sh.desc, sh.col, sh.name], ["-", "-", "Rug"]);

// 11 - label history
const rows = [{ at: "t2", by_doc: "u1", by_name: "A", size: "S", look: "B", theme: "B", article_no: "RC-1" }, { at: "t2", by_doc: "u1", by_name: "A", size: "S", look: "B", theme: "B", article_no: "RC-2" }, { at: "t1", by_doc: "u2", by_name: "B", size: "M", look: "A", article_no: "RC-1" }];
const ps = F.printSets(rows); ck("prints made together are one set, newest first", [ps.length, ps[0].nos, ps[1].theme], [2, ["RC-1", "RC-2"], "A"]);

// 13 - missing items
const art = { rc: null, hasCard: false, started: false, hasSize: false, steps: {} };
ck("an empty article misses everything", F.missingReasons(art, true), ["rc", "card", "price", "size", "costing"]);
ck("a complete article misses nothing", F.missingReasons({ rc: 3, hasCard: true, started: true, hasSize: true, steps: { price: { v: "yes" } } }, true), []);
ck("not-in-Rugs-Connect is not asked when Rugs Connect is not connected", F.missingReasons({ ...art, rc: null }, false).includes("rc"), false);

// 4/8/9 wiring
t("weekly job and 10-minute job are both in the migration", /fair-costing-weekly-check/.test(fs.readFileSync(path.join(here, "fair-migrations", "2026-12-24-fair-upgrades.sql"), "utf8")) && /fair-costing-watch/.test(fs.readFileSync(path.join(here, "fair-migrations", "2026-12-24-fair-upgrades.sql"), "utf8")));
t("the cron actions need the key kept in the database", /b\.cron_key !== ck\) err\("Not allowed\."/.test(SRC));
t("an unchanged page fingerprint returns a tiny answer", /same: true, token/.test(SRC));
t("a short Rugs Connect answer never clears the marks", /if \(n >= 500\) await sb\.from\("fc_rc"\)\.delete\(\)/.test(SRC) && /L\.length >= 500\) \{ if \(rows\.size\)/.test(SRC));
t("the 'not changed' shortcut is off when our own article list changed", /rc_ours === String\(await liveCount\(\)\)/.test(SRC));
console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
