/* test-fair-round2.mjs - 25 Dec 2026
 * Server side of Fair Costing round 2 (A rate book, B approval flow, C staff scan, D visit notes, E backup).
 * Tests the plain functions between FCU-PURE-START and FCU-PURE-END plus source-order checks. Run: node server/test-fair-round2.mjs */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { stripTypeScriptTypes } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, "faircosting-api.index.ts"), "utf8"), MIG = fs.readFileSync(path.join(here, "fair-migrations", "2026-12-24-fair-round2.sql"), "utf8");
let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   got " + JSON.stringify(g) + " wanted " + JSON.stringify(w))); ok ? pass++ : fail++; };
const t = (n, v) => ck(n, !!v, true);
const a = SRC.indexOf("FCU-PURE-START"), b = SRC.indexOf("FCU-PURE-END");
const body = stripTypeScriptTypes(SRC.slice(SRC.indexOf("\n", a), b).replace(/\/\*[\s\S]*$/, ""), { mode: "strip" });
const F = new Function(body + "\nreturn { rateCurrent, rateUsage, approvalMove, approvalPick, rankAfterFair, backupName, backupExpired, backupDiff, stripMoney };")();
const act = (name) => { const i = SRC.indexOf('if (a === "' + name + '"'); return i < 0 ? "" : SRC.slice(i, i + 3500); };
const costAt = SRC.indexOf('if (!seesCost(me)) err("You cannot open costings.", 403);');

// ---- A rate book
const rows = [{ id: 1, item: "Wool", kind: "yarn", rate: 100, valid_from: "2026-12-01" }, { id: 2, item: "wool", kind: "yarn", rate: 120, valid_from: "2026-12-20" }, { id: 3, item: "Wool", kind: "yarn", rate: 150, valid_from: "2027-02-01" }, { id: 4, item: "Wool", kind: "process", rate: 9, valid_from: "2026-12-01" }];
const cur = F.rateCurrent(rows, "2026-12-25");
ck("the newest rate that has started counts; a future one waits", cur.filter((r) => r.kind === "yarn").map((r) => r.rate), [120]);
ck("the same name as yarn and as process stays two rates", cur.length, 2);
ck("same date: the later row wins", F.rateCurrent([{ id: 1, item: "A", kind: "yarn", rate: 1, valid_from: "2026-12-01" }, { id: 2, item: "A", kind: "yarn", rate: 2, valid_from: "2026-12-01" }], "2026-12-25")[0].rate, 2);
const arts = [
  { no: "A1", locked: false, sheet: { cat: "RUG", yarn: [{ n: "Wool | Red | kg", rate: 100 }, { n: "Cotton", rate: 50 }], proc: [{ n: "Wool", rate: 5 }], fwd: 4 } },
  { no: "A2", locked: false, sheet: { yarn: [{ n: "wool", rate: 120 }] } },
  { no: "A3", locked: true, sheet: { yarn: [{ n: "Wool", rate: 90 }] } },
  { no: "A4", locked: false, sheet: null }];
const u = F.rateUsage(arts, "Wool", "yarn", 120);
ck("drafts that use the item with another rate are listed", u.drafts.map((x) => x.no + ":" + x.have), ["A1:100"]);
ck("same rate is only counted, locked costings are only counted", [u.same, u.locked], [1, 1]);
ck("a process rate is matched in the process rows only", F.rateUsage(arts, "Wool", "process", 6).drafts.map((x) => x.where), ["Process row 1"]);
ck("forwarding is matched by product type", F.rateUsage(arts, "rug", "forwarding", 5).drafts.map((x) => x.no), ["A1"]);
ck("an item nobody uses lists nothing", F.rateUsage(arts, "Silk", "yarn", 1).drafts, []);
const rs = act("rateSet");
t("rate book edits are admin only", /if \(!me\.admin\) err\("Only an admin can change the rate book\."/.test(SRC.slice(SRC.indexOf('a === "rateUses"'), SRC.indexOf('a === "rateUses"') + 400)));
t("saving a rate writes only fc_rate_book, never an article", !/from\("fc_articles"\)\.(update|upsert|insert)/.test(SRC.slice(SRC.indexOf('a === "rateUses"'), SRC.indexOf('a === "approve"'))) && !/fc_save_sheet/.test(SRC.slice(SRC.indexOf('a === "rateUses"'), SRC.indexOf('a === "approve"'))));
for (const n of ['"rates"', '"rateBook"', '"rateUses"', '"approve"']) t("action " + n + " is behind the cost check", SRC.indexOf("a === " + n) > costAt && costAt > 0);
t("the rate book table has no filled-in rates", !/insert into fc_rate_book/i.test(MIG));

// ---- B approval
const ap = { state: "draft", checker: "c1", checker_name: "Chet", approver: "p1", approver_name: "Pia" };
const ctx = { sheetSent: true, reasonOk: true };
ck("only the chosen checker can check", [F.approvalMove(ap, { id: "x" }, "check", ctx).err ? "no" : "yes", F.approvalMove(ap, { id: "p1" }, "check", ctx).err ? "no" : "yes", F.approvalMove(ap, { id: "c1" }, "check", ctx).state], ["no", "no", "checked"]);
ck("approving before checking is refused", !!F.approvalMove(ap, { id: "p1" }, "approve", ctx).err, true);
ck("only the chosen approver approves after the check", [!!F.approvalMove({ ...ap, state: "checked" }, { id: "c1" }, "approve", ctx).err, F.approvalMove({ ...ap, state: "checked" }, { id: "p1" }, "approve", ctx).state], [true, "approved"]);
ck("nobody can check a costing that was not sent", !!F.approvalMove(ap, { id: "c1" }, "check", { sheetSent: false, reasonOk: true }).err, true);
ck("send back needs the checker or approver and a reason", [!!F.approvalMove(ap, { id: "z" }, "back", ctx).err, !!F.approvalMove(ap, { id: "c1" }, "back", { sheetSent: true, reasonOk: false }).err, F.approvalMove({ ...ap, state: "checked" }, { id: "p1" }, "back", ctx).state], [true, true, "draft"]);
ck("an approved costing cannot be sent back here", !!F.approvalMove({ ...ap, state: "approved" }, { id: "p1" }, "back", ctx).err, true);
ck("without chosen people nothing moves", !!F.approvalMove(null, { id: "p1" }, "check", ctx).err, true);
const ppl = [{ doc_id: "m", admin: false, cost: true, steps: [] }, { doc_id: "c1", admin: false, cost: true, steps: [] }, { doc_id: "p1", admin: false, cost: false, steps: ["price"] }, { doc_id: "n", admin: false, cost: false, steps: ["shade"] }, { doc_id: "ad", admin: true, cost: false, steps: [] }];
ck("a valid pair is accepted", F.approvalPick({ id: "m", admin: false }, "c1", "p1", ppl), "");
ck("the same person twice is refused", F.approvalPick({ id: "m", admin: false }, "c1", "c1", ppl) !== "", true);
ck("someone without costing access is refused", F.approvalPick({ id: "m", admin: false }, "c1", "n", ppl) !== "", true);
ck("you cannot check your own costing", F.approvalPick({ id: "m", admin: false }, "m", "p1", ppl) !== "", true);
ck("an admin who made it may still pick others", F.approvalPick({ id: "ad", admin: true }, "c1", "p1", ppl), "");
const sv = SRC.slice(SRC.indexOf('if (a === "sheetSave")'), SRC.indexOf('if (a === "versions")'));
t("the price cannot be locked through the old save path", /kind === "lock"\) err\(/.test(sv));
t("sending needs a checker and an approver before anything is saved", sv.indexOf("approvalPick") > 0 && sv.indexOf("approvalPick") < sv.indexOf("fc_save_sheet"));
const ap2 = act("approve");
t("locking happens inside the approve step", /p_kind: "lock"/.test(SRC.slice(SRC.indexOf('if (a === "approve")'), SRC.indexOf('if (a === "approve")') + 4500)));
t("every move is written to fc_log", /what: "Checked"/.test(SRC) && /what: "Approved"/.test(SRC) && /what: "Sent back"/.test(SRC) && /what: "Sent for check"/.test(SRC));
t("the approver is told when it was checked (bell, which WhatsApp reads)", /notify\(\[ap\.approver\]/.test(SRC) && /rz_notify/.test(SRC));
t("the old set step cannot lock the price", /b\.step === "price" && b\.v === "yes"\) err\(/.test(SRC));
t("sending back or reopening resets the approval to draft", /state: "draft", checked_at: null, approved_at: null/.test(SRC.slice(SRC.indexOf('if (a === "set")'), SRC.indexOf('if (a === "add")'))));

// ---- C staff scan
const sc = SRC.slice(SRC.indexOf("async function scanStaff"), SRC.indexOf("// the plain status line"));
t("the staff scan answer adds the price only for cost users", /if \(seesCost\(me\)\) \{/.test(sc) && sc.indexOf("out.price") > sc.indexOf("if (seesCost(me))"));
t("the staff scan is reached only after sign-in (after caller)", SRC.indexOf('a === "scanStaff"') > SRC.indexOf("const me: Me = p ||"));
t("the public scan still answers only the 7 fields", /scanShape\(r,/.test(SRC) && !/scanStaff/.test(SRC.slice(SRC.indexOf("async function scan(b"), SRC.indexOf("const liveCount"))));

// ---- D notes
const notes = [{ article_id: 1, buyer: "Anna", liked: true, asked_price: 40, asked_cur: "USD" }, { article_id: 1, buyer: "Ben", liked: true, asked_price: null }, { article_id: 2, buyer: "Anna", liked: true }, { article_id: 2, buyer: "Cy", liked: false, asked_price: 30, asked_cur: "EUR" }, { article_id: 3, buyer: "Dee", liked: true, is_deleted: true }];
const rk = F.rankAfterFair(notes, [{ id: 1, no: "A1", cat: "x", lot: "L1" }, { id: 2, no: "A2", cat: "x", lot: "L1" }, { id: 3, no: "A3", cat: "x", lot: "L1" }, { id: 4, no: "A4", cat: "x", lot: "L1" }]);
ck("articles are ranked by buyers who liked them", rk.map((r) => r.no + ":" + r.liked), ["A1:2", "A2:1"]);
ck("articles without notes, and removed notes, are left out", rk.length, 2);
ck("asked prices are listed with buyer and currency", rk[0].asked, [{ buyer: "Anna", price: 40, cur: "USD" }]);
t("a note needs a buyer name and a yes/no", /Please write the buyer's name\./.test(SRC) && /Please say whether the buyer liked it\./.test(SRC));
t("only the writer or an admin removes a note, and it is only hidden", /Only the person who wrote it, or an admin/.test(SRC) && /update\(\{ is_deleted: true \}\)\.eq\("id", n!\.id\)/.test(SRC));
t("notes need no cost access (buyer prices are not our costs)", SRC.indexOf('a === "noteAdd"') < costAt);

// ---- E backup
ck("backup name is dated", F.backupName("2026-12-25"), "fc-backup-2026-12-25.json");
const files = ["2026-11-20", "2026-11-25", "2026-12-24"].map((d, i) => ({ id: "f" + i, name: F.backupName(d) })).concat([{ id: "x", name: "holiday.json" }, { id: "y", name: "fc-backup-2026-01-01.txt" }]);
ck("only our dated files older than 30 days are expired", F.backupExpired(files, "2026-12-25", 30).map((f) => f.id), ["f0"]);
ck("a file exactly 30 days old stays", F.backupExpired([{ id: "k", name: F.backupName("2026-11-25") }], "2026-12-25", 30), []);
const bk = { articles: [{ no: "A1", sheet: { a: 1 } }, { no: "A2", sheet: { a: 2 } }, { no: "A3", sheet: { a: 3 } }, { no: "A4", sheet: { a: 4 } }, { no: "A5", sheet: null }] };
const now = [{ id: 1, no: "A1", sheet: { a: 1 } }, { id: 2, no: "A2", sheet: { a: 9 } }, { id: 3, no: "A3", sheet: { a: 9 } }, { id: 5, no: "A5", sheet: { z: 1 } }, { id: 6, no: "A6", sheet: null }];
const d = F.backupDiff(bk, now, new Set([3]));
ck("restore would change only changed, unlocked costings", d.would.map((x) => x.no + (x.empty ? "!" : "")), ["A2", "A5!"]);
ck("locked costings are listed and left alone", d.locked, ["A3"]);
ck("articles missing now are listed, not created", d.gone, ["A4"]);
ck("new articles since the backup are listed", d.added, ["A6"]);
ck("a deleted article is not counted as present", F.backupDiff({ articles: [{ no: "Z", sheet: {} }] }, [{ id: 1, no: "Z", sheet: {}, is_deleted: true }], new Set()).gone, ["Z"]);
const rr = SRC.slice(SRC.indexOf('a === "backupPreview"'), SRC.indexOf('a === "backupPreview"') + 4200);
t("the preview does not write costings", rr.indexOf("fc_save_sheet") > rr.indexOf('a === "backupPreview") return json'));
t("restore is admin only, needs a reason, and writes a log line", /Only an admin can do this\./.test(rr) && /at least 10 letters/.test(rr) && /restore_log/.test(rr) && /Restored from backup/.test(rr));
t("restore never blanks a costing", /if \(w\.empty\) continue/.test(rr));
t("only files from our backup folder can be read back", /is not one of the backups/.test(SRC));
t("only dated backup files are deleted after 30 days", /backupExpired\(await backupFiles\(tok\), day, 30\)/.test(SRC));
t("the backup cron checks the cron key", /a === "backupCron"/.test(SRC.slice(SRC.indexOf('a === "healthCron"'), SRC.indexOf('a === "healthCron"') + 400)));
t("the daily job is scheduled in the migration without printing a key", /fair-costing-daily-backup/.test(MIG) && !/Bearer/i.test(MIG));
t("the backup covers articles, costings, photos list and Rugs Connect", /allRows\("fc_articles"\)/.test(SRC) && /allRows\("fc_photos"/.test(SRC) && /allRows\("fc_rc"/.test(SRC));
t("the state answer carries the last backup", /out\.backup = \{ last: s\.backup_last/.test(SRC));
t("the migration is only new tables and a job (no change to old data)", !/(delete from|drop table|truncate|update fc_|alter table fc_(articles|steps|rates))/i.test(MIG));
t("every new table has row-level security on", ["fc_rate_book", "fc_approvals", "fc_visit_notes"].every((x) => new RegExp("alter table " + x + " enable row level security").test(MIG)));

console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
