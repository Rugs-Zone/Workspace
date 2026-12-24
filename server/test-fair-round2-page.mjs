/* test-fair-round2-page.mjs - 25 Dec 2026
 * Real headless Edge on modules/fair-costing.html and scan.html with a pretend server. Page side of Fair Costing round 2:
 * A rate book, B approval buttons, C staff scan card (360 px phone), D buyer notes + After fair, E backup line + restore preview.
 * Run: node server/test-fair-round2-page.mjs */
import path from "node:path"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", SRC = path.join(__dirname, "..", "modules", "fair-costing.html"), SCAN = path.join(__dirname, "..", "scan.html");
let pass = 0, fail = 0; process.on("uncaughtException", (e) => { if (!/TargetClosed/.test(String(e))) { console.error(e); process.exit(1); } });
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };
const ckT = (n, g) => ck(n, !!g, true);
const mk = (id, no, cat, extra = {}) => Object.assign({ id, lot: "HTX27 LOT 1", no, cat, img: "", n: 1, hasCard: true, rc: 2, draft: false, started: true, hasSize: true, steps: {} }, extra);
const AP = { state: "draft", checker: "chk", checkerName: "Chet", approver: "apr", approverName: "Pia", sentBy: "Maker", sentAt: "2026-12-24T10:00:00Z" };
let ARTS = [mk(1, "RC-CAR26-0001", "CAR & RUG", { steps: { sheet: { v: "yes", by: "A", at: "2026-12-20T10:00:00Z" }, price: { v: "yes", by: "A", at: "2026-12-20T11:00:00Z", amt: 12, cur: "USD", unit: "sqm" } }, ap: { ...AP, state: "approved" } }),
  mk(2, "RC-POUF26-0002", "POUF", { hasCard: false, rc: null, started: false, hasSize: false }), mk(3, "RC-CAR26-0003", "CAR & RUG", { draft: true }),
  mk(4, "RC-CAR26-0004", "CAR & RUG", { steps: { sheet: { v: "yes", by: "M", at: "2026-12-24T10:00:00Z" } }, ap: { ...AP } })];
const SHEET = { cat: "Hand-tufted", designer: "", date: "2026-12-20", size: "", w: 160, l: 230, wt: 5, unit: "sqm", yarn: [{ n: "Wool", qty: 2, u: "kg", waste: 10, rate: 240 }], proc: [{ n: "WEAVING", pcs: 1, u: "pc", rate: 100 }], fwd: 50, fwdBy: "sqm", oh: 30, margin: 0, fx: 90, final: "", notes: "", chk: {} };
const calls = []; let ME = { id: "adm", name: "Tester", admin: true, cost: true, steps: ["shade", "photo", "photowiz", "sheet", "price", "pricewiz"] };
let RATES = []; let BK = { last: "2026-12-25T01:00:00Z", mins: 90, error: "", name: "fc-backup-2026-12-25.json" };
const PEOPLE = [{ id: "adm", name: "Tester", admin: true, cost: true, steps: [] }, { id: "chk", name: "Chet", admin: false, cost: true, steps: [] }, { id: "apr", name: "Pia", admin: false, cost: false, steps: ["price"] }, { id: "nob", name: "Nobody", admin: false, cost: false, steps: ["shade"] }];
const NOTES = [{ id: 1, buyer: "Anna", liked: true, asked: 40, cur: "USD", remark: "nice colour", by: "Tester", byDoc: "adm", at: "2026-12-24T09:00:00Z" }];
const reply = (b) => {
  calls.push(b);
  switch (b.action) {
    case "state": return { ok: true, me: ME, articles: ARTS, cats: ["CAR & RUG", "POUF"], people: PEOPLE, rcOn: true, staff: [], recent: [], token: "T" + calls.length, health: { rc: { on: true, last: "x", mins: 3, level: "green", error: "" }, sync: { on: false }, backup: BK } };
    case "sheetGet": return { ok: true, sheet: JSON.parse(JSON.stringify(SHEET)), rev: 3, card: "", log: [], conf: [] };
    case "rates": return { ok: true, rates: [["Wool", "kg", 240]] };
    case "healthGet": return { ok: true, run: "", at: "", open: false, total: 0, broken: [] };
    case "rateBook": return { ok: true, current: RATES, history: RATES, today: "2026-12-25", canEdit: ME.admin };
    case "rateUses": case "rateSet": if (b.action === "rateSet") RATES = [{ id: 1, item: b.item, kind: b.kind, unit: b.unit, rate: b.rate, currency: b.currency, valid_from: b.valid_from, set_by_name: "Tester", at: "2026-12-25T10:00:00Z" }]; return { ok: true, uses: { drafts: [{ no: "RC-CAR26-0003", where: "Yarn row 1", have: 240, now: Number(b.rate) }], same: 0, locked: 2 } };
    case "sheetSave": return { ok: true, article: ARTS[2] };
    case "approve": return { ok: true, article: ARTS[3] };
    case "afterFair": return { ok: true, notes: 3, buyers: 2, rows: [{ id: 3, no: "RC-CAR26-0003", cat: "CAR & RUG", lot: "HTX27 LOT 1", liked: 2, notLiked: 0, buyers: ["Anna", "Ben"], asked: [{ buyer: "Anna", price: 40, cur: "USD" }], notes: 2 }, { id: 1, no: "RC-CAR26-0001", cat: "CAR & RUG", lot: "HTX27 LOT 1", liked: 1, notLiked: 1, buyers: ["Cy"], asked: [], notes: 2 }] };
    case "noteList": return { ok: true, notes: NOTES };
    case "noteAdd": return { ok: true, notes: [{ id: 2, buyer: b.buyer, liked: b.liked, asked: b.asked === "" ? null : Number(b.asked), cur: b.cur, remark: b.remark, by: "Tester", byDoc: "adm", at: "2026-12-25T10:00:00Z" }, ...NOTES] };
    case "backupNow": return { ok: true, name: "fc-backup-2026-12-25.json", articles: 4, state: { last: "2026-12-25T10:00:00Z" } };
    case "backupList": return { ok: true, files: [{ id: "f1", name: "fc-backup-2026-12-24.json", size: 20480 }], state: {} };
    case "backupPreview": return { ok: true, backup: { day: "2026-12-24", at: "x", articles: 4 }, would: ["RC-CAR26-0003"], wouldN: 1, blank: 0, locked: ["RC-CAR26-0001"], lockedN: 1, gone: [], goneN: 0, added: [], addedN: 0, same: 2 };
    case "backupRestore": return { ok: true, restored: 1, skippedLocked: 1, skipped: [] };
    default: return { ok: true };
  }
};
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
async function open(me) {
  ME = me; const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = []; page.on("pageerror", (e) => errs.push(String(e)));
  await page.addInitScript(() => { window.__RC_SSO__ = { sessionToken: "t", fairCostingApi: "http://fc.test/api" }; window.print = () => {}; });
  await page.route("http://fc.test/**", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(reply(b)) }); });
  await page.goto("file:///" + SRC.replace(/\\/g, "/")); await page.waitForSelector(".stats"); return { page, errs, ctx };
}
const txt = (page, s) => page.$eval(s, (e) => e.textContent.replace(/\s+/g, " ").trim());
const ADMIN = { id: "adm", name: "Tester", admin: true, cost: true, steps: ["shade", "photo", "photowiz", "sheet", "price", "pricewiz"] };

console.log("\nA Rate book");
let { page, errs, ctx } = await open(ADMIN);
await page.click('[data-a="tab"][data-k="rate"]'); await page.waitForSelector("#rbI");
ckT("an empty rate book says nothing is filled in", /none are filled in for you/.test(await txt(page, "#main")));
await page.fill("#rbI", "Wool"); await page.fill("#rbR", "250"); await page.fill("#rbU", "kg"); await page.click('[data-a="rateUse"]'); await page.waitForSelector("#rbU2 .note");
ckT("'which drafts use it' lists the draft and says nothing was changed", /RC-CAR26-0003/.test(await txt(page, "#rbU2")) && /Nothing in any draft was changed/.test(await txt(page, "#rbU2")) && /2 locked costings/.test(await txt(page, "#rbU2")));
ckT("checking does not save a rate", !calls.some((c) => c.action === "rateSet"));
await page.click('[data-a="rateSave"]'); await page.waitForSelector("#main tbody tr"); await page.waitForSelector("#rbU2 .note");
ckT("saving sends item, kind, unit, rate, currency and date", calls.some((c) => c.action === "rateSet" && c.item === "Wool" && c.rate === "250" && c.kind === "yarn" && c.unit === "kg" && c.currency === "INR" && c.valid_from === "2026-12-25"));
ckT("the saved rate is in the table", /Wool/.test(await txt(page, "#main tbody")) && /₹250/.test(await txt(page, "#main tbody")));
ckT("the draft list is shown again after saving", /RC-CAR26-0003/.test(await txt(page, "#rbU2")));
await ctx.close();
({ page, errs, ctx } = await open({ ...ADMIN, id: "chk", admin: false }));
await page.click('[data-a="tab"][data-k="rate"]'); await page.waitForSelector("#main .card");
ck("a person who is not an admin gets no edit form", await page.$("#rbI"), null);
await ctx.close();
({ page, errs, ctx } = await open({ id: "nob", name: "Nobody", admin: false, cost: false, steps: ["shade"] }));
ck("a person without cost access has no Rate book tab", await page.$('[data-a="tab"][data-k="rate"]'), null);
ckT("but has the After fair tab", !!(await page.$('[data-a="tab"][data-k="fair"]')));
await ctx.close();

console.log("\nB Approval flow");
({ page, errs, ctx } = await open(ADMIN));
await page.reload(); await page.waitForSelector(".stats"); await page.waitForSelector('.feed [data-a="cost"][data-id="3"]'); await page.click('.feed [data-a="cost"][data-id="3"]'); await page.waitForSelector("#cConf"); await page.waitForTimeout(300);
calls.length = 0; await page.click('[data-sv="send"]');
await page.waitForSelector("#apC");
ckT("sending asks who checks and who approves (people with costing access only)", /Chet/.test(await txt(page, "#apC")) && /Pia/.test(await txt(page, "#apC")) && !/Nobody/.test(await txt(page, "#apC")));
await page.click("#apGo"); ckT("choosing nobody is refused on the page", /choose both/.test(await txt(page, "#apE")) && !calls.some((c) => c.action === "sheetSave"));
await page.selectOption("#apC", "chk"); await page.selectOption("#apA", "chk"); await page.click("#apGo"); ckT("the same person twice is refused on the page", /two different/.test(await txt(page, "#apE")));
await page.selectOption("#apA", "apr"); await page.click("#apGo"); await page.waitForTimeout(400);
ckT("the costing is sent with the checker and the approver", calls.some((c) => c.action === "sheetSave" && c.kind === "send" && c.checker === "chk" && c.approver === "apr"));
await page.evaluate(() => document.getElementById("dlg").close());
await ctx.close();
for (const [who, id, want] of [["the checker", "chk", ["Mark as checked", "Not OK, send back"]], ["the approver", "apr", ["Not OK, send back"]], ["somebody else", "adm", []]]) {
  ({ page, errs, ctx } = await open({ id, name: who, admin: id === "adm", cost: true, steps: ["sheet", "price"] }));
  await page.click('[data-a="tab"][data-k="cost"]'); await page.waitForSelector('[data-a="cost"][data-id="4"]', { timeout: 5000 }).catch(() => {}); await page.click('[data-a="cost"][data-id="4"]').catch(() => {}); await page.waitForSelector("#cConf", { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(300);
  const btns = await page.$$eval(".foot .btn", (b) => b.map((x) => x.textContent.trim())).catch(() => []);
  ck(who + " sees the right buttons", ["Mark as checked", "Approve and lock", "Not OK, send back"].filter((x) => btns.includes(x)), want);
  ckT(who + ": the status line names the people", /Waiting for check/.test(await txt(page, ".apl").catch(() => "")) && /Chet/.test(await txt(page, ".apl").catch(() => "")));
  if (id === "chk") { calls.length = 0; await page.click('[data-ap="check"]'); await page.waitForTimeout(300); ckT("Mark as checked asks the server for the check step", calls.some((c) => c.action === "approve" && c.move === "check" && c.id === 4)); }
  if (id === "apr") { calls.length = 0; await page.click('[data-sv="no"]'); await page.waitForSelector("#rsT"); await page.fill("#rsT", "abc"); await page.click("#rsGo"); ckT("sending back needs at least 5 letters", /at least 5/.test(await txt(page, "#rsE")) && !calls.some((c) => c.action === "approve")); await page.fill("#rsT", "Rate looks wrong"); await page.click("#rsGo"); await page.waitForTimeout(300); ckT("the reason goes to the server", calls.some((c) => c.action === "approve" && c.move === "back" && c.reason === "Rate looks wrong")); }
  await ctx.close();
}
ARTS[3].ap = { ...AP, state: "checked" };
({ page, errs, ctx } = await open({ id: "apr", name: "Pia", admin: false, cost: true, steps: ["sheet", "price"] }));
await page.click('[data-a="tab"][data-k="cost"]'); await page.waitForSelector('[data-a="cost"][data-id="4"]'); await page.click('[data-a="cost"][data-id="4"]'); await page.waitForSelector("#cConf"); await page.waitForTimeout(300);
ckT("after the check the approver gets Approve and lock", (await page.$$eval(".foot .btn", (b) => b.map((x) => x.textContent.trim()))).includes("Approve and lock"));
ck("the old 'Confirm price and lock' button is gone", await page.$('[data-sv="lock"]'), null);
calls.length = 0; await page.click('[data-ap="approve"]'); await page.waitForTimeout(300); ckT("Approve asks the server (it locks there)", calls.some((c) => c.action === "approve" && c.move === "approve") && !calls.some((c) => c.action === "sheetSave" && c.kind === "lock"));
await ctx.close();

console.log("\nD After fair and buyer notes");
({ page, errs, ctx } = await open(ADMIN));
await page.click('[data-a="tab"][data-k="fair"]'); await page.waitForSelector("#main tbody tr");
ck("articles are listed by buyers who liked them", await page.$$eval("#main tbody tr", (r) => r.map((x) => x.children[1].textContent.trim())), ["RC-CAR26-0003", "RC-CAR26-0001"]);
ckT("asked prices and buyer names show", /Anna \$40/.test(await txt(page, "#main tbody")) && /Anna, Ben/.test(await txt(page, "#main tbody")));
const dl = page.waitForEvent("download"); await page.click('[data-a="afXls"]'); const d = await dl; ckT("the Excel export has a file name", /after-fair|After fair/i.test(d.suggestedFilename()));
await page.click('[data-a="notes"][data-id="3"]'); await page.waitForSelector("#nGo"); ckT("the notes dialog lists the older note with who wrote it", /Anna/.test(await txt(page, "#dlg")) && /nice colour/.test(await txt(page, "#dlg")));
calls.length = 0; await page.click("#nGo"); ckT("a note needs liked / not liked first", /choose Liked/.test(await txt(page, "#nE")));
await page.click("#nY"); await page.click("#nGo"); ckT("a note needs a buyer name", /buyer's name/.test(await txt(page, "#nE")) && !calls.some((c) => c.action === "noteAdd"));
await page.fill("#nB", "Dee"); await page.fill("#nA", "35"); await page.fill("#nR", "wants blue"); await page.click("#nGo"); await page.waitForTimeout(300);
ckT("the note goes to the server with price and remark", calls.some((c) => c.action === "noteAdd" && c.id === 3 && c.buyer === "Dee" && c.liked === true && c.asked === "35" && c.cur === "USD" && c.remark === "wants blue"));
ckT("the new note shows in the list", /Dee/.test(await txt(page, "#dlg")));
await page.evaluate(() => document.getElementById("dlg").close());
await ctx.close();

console.log("\nE Backup");
({ page, errs, ctx } = await open(ADMIN));
ckT("the dashboard says when the last backup was", /Last backup/.test(await txt(page, "#hbar")) && /1 h ago/.test(await txt(page, "#hbar")));
ck("a fresh backup is green", await page.$$eval("#hbar .h:last-child .dot", (d) => d[0].className), "dot green");
calls.length = 0; await page.click('[data-a="bkNow"]'); await page.waitForTimeout(300); ckT("Back up now asks the server", calls.some((c) => c.action === "backupNow"));
await page.click('[data-a="bkList"]'); await page.waitForSelector('[data-a="bkPrev"]'); await page.click('[data-a="bkPrev"]'); await page.waitForSelector("#bkOut .note");
ckT("the preview says nothing has changed yet and lists what would change", /Nothing has been changed yet/.test(await txt(page, "#bkOut")) && /RC-CAR26-0003/.test(await txt(page, "#bkOut")) && /locked costing/.test(await txt(page, "#bkOut")));
ckT("the preview itself never restores", !calls.some((c) => c.action === "backupRestore"));
await page.click('[data-a="bkRestore"]'); await page.waitForSelector("#rsT"); await page.fill("#rsT", "short"); await page.click("#rsGo"); ckT("restore needs a reason of 10 letters", /at least 10/.test(await txt(page, "#rsE")) && !calls.some((c) => c.action === "backupRestore"));
await page.fill("#rsT", "Wrong figures were saved yesterday"); await page.click("#rsGo"); await page.waitForTimeout(400); ckT("restore sends file and reason", calls.some((c) => c.action === "backupRestore" && c.file === "f1" && c.reason === "Wrong figures were saved yesterday"));
await ctx.close();
BK = { last: "", mins: null, error: "", name: "" };
({ page, errs, ctx } = await open(ADMIN)); ck("no backup yet is red", await page.$$eval("#hbar .h:last-child .dot", (d) => d[0].className), "dot red");
({ page: _p, ctx: _c } = { page, ctx });
ck("the page has no errors", errs, []); await ctx.close();
({ page, errs, ctx } = await open({ id: "chk", name: "Chet", admin: false, cost: true, steps: [] }));
ck("a person who is not an admin has no backup buttons", await page.$('[data-a="bkNow"]'), null); await ctx.close();

console.log("\nC Staff scan card (phone, 360 px)");
const scanCalls = []; let STAFF = { ok: true, found: true, article: { id: 3, no: "RC-CAR26-0003", cat: "CAR & RUG", lot: "HTX27 LOT 1", img: "", status: "Approved and locked", price: { amt: 14.5, cur: "USD", unit: "sqm", locked: true }, notes: [] } }, SAVED = null;
async function scanPage(doer, staff, status = 200) {
  const c = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true }), pg = await c.newPage(), e = []; pg.on("pageerror", (x) => e.push(String(x)));
  await pg.addInitScript((d) => { if (d) localStorage.setItem("deleg_doer", JSON.stringify(d)); }, doer);
  await pg.route("https://asbgfjngxsabnnzgxugu.supabase.co/**", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); scanCalls.push(b);
    const body = b.action === "scan" ? { ok: true, p: { name: "Rug one", desc: "Soft", tech: "Tufted", mat: "Wool", col: "Blue", size: "160x230", wt: "5 kg", img: "" }, full: "https://www.rugsconnect.com/p/x" } : b.action === "scanStaff" ? staff : b.action === "noteAdd" ? (SAVED = b, { ok: true, notes: [{ buyer: b.buyer, liked: b.liked, asked: b.asked === "" ? null : +b.asked, cur: b.cur, remark: b.remark, by: "Tester" }] }) : { ok: true };
    await r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) }); });
  await pg.goto("file:///" + SCAN.replace(/\\/g, "/") + "?p=0b1c2d3e-0000-4000-8000-123456789abc"); await pg.waitForSelector(".card"); await pg.waitForTimeout(500); return { pg, e, c };
}
let S1 = await scanPage({ session_token: "tok" }, STAFF);
ckT("a signed-in staff member sees the Fair Costing card with status and price", /Approved and locked/.test(await S1.pg.$eval(".st", (e) => e.textContent)) && /\$14\.50 per sqm/.test(await S1.pg.$eval(".st", (e) => e.textContent)));
ckT("the session token is sent to the server", scanCalls.some((c) => c.action === "scanStaff" && c.session_token === "tok" && c.p === "0b1c2d3e-0000-4000-8000-123456789abc"));
ck("nothing is wider than the 360 px phone", await S1.pg.evaluate(() => document.documentElement.scrollWidth <= 360), true);
ckT("touch buttons are at least 48 px high", await S1.pg.$$eval(".st .pick, .st .go", (b) => b.length === 3 && b.every((x) => x.getBoundingClientRect().height >= 48)));
await S1.pg.click(".st .go"); ckT("a note needs liked first", /choose Liked/.test(await S1.pg.$eval(".er", (e) => e.textContent)));
await S1.pg.click(".st .pick"); await S1.pg.fill("#nB", "Eva"); await S1.pg.fill("#nA", "30"); await S1.pg.click(".st .go"); await S1.pg.waitForTimeout(400);
ckT("the note is saved with article, buyer, liked and price", SAVED && SAVED.id === 3 && SAVED.buyer === "Eva" && SAVED.liked === true && SAVED.asked === "30");
ckT("the new note shows under the form", /Eva/.test(await S1.pg.$eval(".nl", (e) => e.textContent)));
ckT("the public part is still there", /Rug one/.test(await S1.pg.$eval("h1", (e) => e.textContent)));
ck("no page errors", S1.e, []); await S1.c.close();
scanCalls.length = 0; S1 = await scanPage(null, STAFF);
ck("signed out: no staff card and no staff request", [await S1.pg.$(".st"), scanCalls.some((c) => c.action === "scanStaff")], [null, false]);
ckT("signed out: still the 7 public fields", /Tufted/.test(await S1.pg.$eval("dl", (e) => e.textContent))); await S1.c.close();
S1 = await scanPage({ session_token: "old" }, { ok: false, error: "Please sign in to Rugs Zone again." }, 401);
ck("an expired sign-in shows only the public card, no error", [await S1.pg.$(".st"), S1.e], [null, []]); await S1.c.close();
S1 = await scanPage({ session_token: "tok" }, { ok: true, found: false, article: null });
ck("a product that is not in Fair Costing adds nothing", await S1.pg.$(".st"), null); await S1.c.close();
S1 = await scanPage({ session_token: "tok" }, { ok: true, found: true, article: { id: 3, no: "RC-CAR26-0003", cat: "CAR & RUG", lot: "L", img: "", status: "2 of 4 steps done", notes: [] } });
ckT("a person without cost access sees no price", !/\$|₹/.test(await S1.pg.$eval(".st", (e) => e.textContent))); await S1.c.close();

await browser.close(); console.log("\n" + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
