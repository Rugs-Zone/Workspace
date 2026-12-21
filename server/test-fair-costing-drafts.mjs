/* test-fair-costing-drafts.mjs - 21 Dec 2026
 * Real headless Edge on modules/fair-costing.html with a pretend server that stores sheets through the REAL clean()
 * cut out of server/faircosting-api.index.ts, so a field the server would drop is dropped here too.
 * Uses three REAL drafts (RC-CAR26-0443, RC-RUG26-0389, RC-CAR26-0330, copied from the database on 21 Dec 2026).
 * Checks: opening changes nothing, a guessed product type is only a suggestion, pending shows for drafts nobody opened,
 * Save draft keeps every new field (product type, size unit, perimeter units, USD rate, overhead, margin),
 * reopening shows the saved values, Print says DRAFT with the pending list (a finalised costing does not),
 * Read this card fills colour / quality / product type and refreshes Pending without losing saved values.
 * Run:  node server/test-fair-costing-drafts.mjs
 */
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SRC = process.argv[2] || path.join(__dirname, "..", "modules", "fair-costing.html");
const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, "test-data", "fc-drafts-2026-12-21.json"), "utf8"));
const clone = (o) => JSON.parse(JSON.stringify(o));

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };
const ckT = (n, g) => ck(n, !!g, true);

// the server's own clean() and calc(), as they ship
const src = fs.readFileSync(path.join(__dirname, "faircosting-api.index.ts"), "utf8");
const strip = (t) => t.replace(/:\s*string\[\]/g, "").replace(/:\s*(any|number|string)\b/g, "");
const cleanFn = new Function(strip(src.slice(src.indexOf("const txt = "), src.indexOf("function flat(s")) + "\nreturn clean;"))();
const calcFn = new Function("const num = (v) => (v === '' || v == null || isNaN(v) ? 0 : +v), r2 = (v) => Math.round(v * 100) / 100;\n" + strip(src.slice(src.indexOf("function calc(c: any) {"), src.indexOf("const txt = "))) + "\nreturn calc;")();

const CARD = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
const mk = (id, no, cat, extra = {}) => Object.assign({ id, lot: "HTX27 LOT 1", no, cat, img: "", n: 4, hasCard: true, rc: null, draft: true, steps: {} }, extra);
const ARTS = [mk(269, "RC-CAR26-0443", "CAR & RUG"), mk(227, "RC-RUG26-0389", "CAR & RUG"), mk(240, "RC-CAR26-0330", "CAR & RUG"), mk(900, "RC-CAR26-0900", "CAR & RUG", { draft: false, steps: { sheet: { v: "yes", by: "x" } } })];
const DB = {};
for (const id of [269, 227, 240]) DB[id] = clone(REAL[id].sheet);
DB[900] = Object.assign(clone(REAL[240].sheet), { cat: "Hand-tufted" });
const saves = [];
const reply = (b) => {
  switch (b.action) {
    case "state": return { ok: true, me: { name: "Tester", admin: true, cost: true, steps: ["shade", "photo", "photowiz", "sheet", "price", "pricewiz"] }, articles: ARTS, cats: ["CAR & RUG"], people: [], rcOn: false, staff: [], recent: [], fair: "HTX27" };
    case "sheetGet": return { ok: true, sheet: clone(DB[b.id]), rev: 1, card: CARD, log: [] };
    case "rates": return { ok: true, rates: [] };
    case "sheetSave": { saves.push(b); DB[b.id] = cleanFn(b.sheet); const a = ARTS.find((x) => x.id === b.id); a.draft = b.kind === "draft"; if (b.kind === "send") a.steps.sheet = { v: "yes", by: "x" }; return { ok: true, article: a }; }
    case "cardRead": return { ok: true, card: CARD, read: { ptype: "carpet", cat: "", designer: "", size: "", w: "", l: "", wt: "", notes: "", yarn: [{ n: "Polyester | Green", qty: 1.2, u: "kg", waste: 10, rate: 240 }], proc: [], chk: {} } };
    default: return { ok: true };
  }
};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.addInitScript(() => { window.__RC_SSO__ = { sessionToken: "t", fairCostingApi: "http://fc.test/api" }; window.print = () => { window.__print = document.getElementById("prt").innerText; }; });
await page.route("http://fc.test/**", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(reply(b)) }); });
const val = (sel) => page.$eval(sel, (e) => e.value);
const txt = (sel) => page.$eval(sel, (e) => e.textContent.trim());
const boot = async () => { await page.goto("file:///" + SRC.replace(/\\/g, "/")); await page.waitForSelector(".stats"); };
const open = async (id, state = "all") => { await boot(); await page.click("[data-a=tab][data-k=cost]"); await page.waitForSelector("#cI"); await page.selectOption("#cFl", state); await page.click("#cI [data-a=cost][data-id='" + id + "']"); await page.waitForSelector("#cPrint"); };
const save = async () => { const n = saves.length; await page.click("[data-sv=draft]"); await page.waitForFunction(() => /draft saved/.test(document.getElementById("toast").textContent)); await page.waitForFunction((k) => true, n); };
const chips = () => page.$$eval("#cPendTop .pchip", (b) => b.map((x) => x.textContent));

console.log("\nPending shows for drafts nobody opened");
await boot();
await page.waitForFunction(() => document.querySelectorAll(".feed li .pcount").length >= 3 && !/checking/.test(document.querySelector(".feed")?.textContent || ""));
const feed = await page.$$eval(".feed li", (l) => l.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
ckT("all three drafts are listed on the dashboard with a pending count, none opened", feed.length === 3 && feed.every((t) => /\d+ pending|Ready to finalise/.test(t)));
ckT("the dashboard shows a total of pending items", /\d+ pending in all/.test(await txt(".dcount")) || /\d+ pending in all/.test(await page.$eval(".dcount", (e) => e.parentElement.textContent)));
ck("nothing was saved by only looking", saves.length, 0);

const EXPECT_TYPE = { 269: "Carpet / Rug", 227: "Carpet / Rug", 240: "Hand-tufted" };
for (const id of [269, 227, 240]) {
  const orig = clone(REAL[id].sheet), base = cleanFn(orig), no = REAL[id].no;
  console.log("\n" + no + " - open, change one value, Save draft, reload");
  const before = saves.length;
  await open(id, "draft");
  await page.waitForTimeout(300);
  ck("opening saved nothing", saves.length, before);
  ck("product type is NOT chosen for you (shows Choose...)", await val("select[data-pt]"), "");
  ckT("the guess is shown as a suggestion: " + EXPECT_TYPE[id], new RegExp("Suggested product type: " + EXPECT_TYPE[id].replace(/[/()]/g, ".")).test(await txt(".note.hint")));
  ck("the stored product text is untouched", DB[id].cat, orig.cat);
  // maths of the old rows is as before: page price == server price for the stored sheet
  const clientUsd = parseFloat((await txt("#cUsd")).replace(/[^0-9.]/g, ""));
  const serverUsd = calcFn(base).final;
  ckT("old units (g / sqft / sqm / pieces) give the same price as the server: " + clientUsd + " = " + serverUsd, Math.abs(clientUsd - serverUsd) < 0.006);
  const chipsOpen = await chips();
  const card = await txt("#cI .pnd[data-pid='" + id + "']");
  ckT("the pending count on the list card equals the chips in the open draft (" + chipsOpen.length + ")", new RegExp(chipsOpen.length ? chipsOpen.length + " pending" : "Ready").test(card));
  await page.fill("[data-p=designer]", "TESTER");
  await save();
  const want = clone(base); want.designer = "TESTER";
  ck("Save draft changed ONLY the designer (everything else is as the server would store the original)", DB[id], want);
  await open(id, "draft");
  ck("reopened: designer is TESTER", await val("[data-p=designer]"), "TESTER");
  ck("reopened: width, length, weight, forwarding, overhead, margin, USD rate as before", [await val("[data-p=w]"), await val("[data-p=l]"), await val("[data-p=wt]"), await val("[data-p=fwd]"), await val("[data-p=oh]"), await val("[data-p=margin]"), await val("[data-p=fx]")], [String(orig.w), String(orig.l), String(orig.wt), String(orig.fwd), String(orig.oh), String(orig.margin), String(orig.fx)]);
  ck("reopened: still only a suggestion", await val("select[data-pt]"), "");
}

console.log("\nRC-RUG26-0389 - every new field saved: type, size unit, perimeter units, USD rate, overhead, margin");
await open(227, "draft");
await page.click("[data-conf]");
ck("confirmed type is in the select", await val("select[data-pt]"), "carpet");
ck("confirming on a saved draft did NOT change its forwarding (55)", await val("[data-p=fwd]"), "55");
ckT("the usual figures are offered, not forced", /Fill in the usual figures/.test(await txt(".note.hint")));
await page.selectOption("select[data-su]", "in");
ck("width now shown in inches (72 cm = 28.35 in)", await val("[data-p=w]"), "28.35");
await page.selectOption("[data-p='proc.0.u']", "pmtr");
await page.selectOption("[data-p='proc.1.u']", "pft");
await page.fill("[data-p=fx]", "95"); await page.fill("[data-p=oh]", "30"); await page.fill("[data-p=margin]", "5");
await save();
const st = DB[227];
ck("stored: product type", st.cat, "Carpet / Rug (pitloom, handloom)");
ck("stored: size unit", st.su, "in");
ck("stored: width and length are still centimetres (72 x 122)", [st.w, st.l], [72, 122]);
ck("stored: perimeter units on the process rows", [st.proc[0].n, st.proc[1].n], ["Printing | pmtr", "PASTING | pft"]);
ck("stored: USD rate, overhead, margin", [st.fx, st.oh, st.margin], [95, 30, 5]);
await open(227, "draft");
ck("reopened: product type", await val("select[data-pt]"), "carpet");
ck("reopened: no suggestion line any more", await page.$$eval(".note.hint", (n) => n.filter((x) => /Suggested/.test(x.textContent)).length), 0);
ck("reopened: size unit is inch", await val("select[data-su]"), "in");
ck("reopened: process units", [await val("[data-p='proc.0.u']"), await val("[data-p='proc.1.u']")], ["pmtr", "pft"]);
ck("reopened: USD rate, overhead, margin", [await val("[data-p=fx]"), await val("[data-p=oh]"), await val("[data-p=margin]")], ["95", "30", "5"]);
ck("reopened: yarn rows and the other process rows are untouched", [DB[227].yarn, DB[227].proc.slice(2)], [cleanFn(REAL[227].sheet).yarn, cleanFn(REAL[227].sheet).proc.slice(2)]);

console.log("\nPrint");
await page.click("#cPrint");
let pr = await page.evaluate(() => window.__print);
ckT("a draft prints with DRAFT on the page", /DRAFT/.test(pr));
ckT("and the pending items listed at the bottom", /Still pending/.test(pr) && /rate missing/.test(pr));
ckT("the perimeter units show by name on the sheet", /mtr \(perimeter\)/.test(pr) && /ft \(perimeter\)/.test(pr));
await page.evaluate(() => { window.__print = ""; });
await open(900, "all");
ckT("a finalised costing has no pending chips", (await page.$$("#cPendTop")).length === 0);
await page.click("#cPrint");
pr = await page.evaluate(() => window.__print);
ckT("a finalised costing prints without DRAFT and without the pending list", !/DRAFT/.test(pr) && !/Still pending/.test(pr) && /Cost total/.test(pr));
ckT("Total sqm and GSM work on a finalised costing too", (await val("#cSq")) === "3.74" && (await val("#cGsm")) === "3406");
await boot(); await page.click("[data-a=tab][data-k=cost]"); await page.waitForSelector("#cI"); await page.selectOption("#cFl", "draft");
await page.evaluate(() => { window.__print = ""; });
await page.click("#cI [data-a=cprint][data-id='240']");
await page.waitForFunction(() => window.__print);
ckT("printing from the list also says DRAFT with the pending list", /DRAFT/.test(await page.evaluate(() => window.__print)) && /Still pending/.test(await page.evaluate(() => window.__print)));

console.log("\nRC-CAR26-0443 - Read this card on a draft");
const beforeRead = clone(DB[269]), savesBefore = saves.length;
await open(269, "draft");
const chipsBefore = await chips();
ckT("before: quantity and rate are pending", chipsBefore.includes("POLYESTER: quantity missing") && chipsBefore.includes("POLYESTER: rate missing"));
await page.click("#cSaved");
await page.waitForFunction(() => /Shade card read/.test(document.getElementById("toast").textContent));
ck("quality and colour are filled in", [await val("[data-p='yarn.0.n']"), await val("[data-c]")], ["Polyester", "Green"]);
ck("product type is filled in from the card", await val("select[data-pt]"), "carpet");
ck("saved designer, size and weight are kept (the card had none; TESTER is what the earlier save stored)", [await val("[data-p=designer]"), await val("[data-p=w]"), await val("[data-p=l]"), await val("[data-p=wt]")], ["TESTER", "160", "230", "5.745"]);
ck("the saved process row is kept (the card had none)", await val("[data-p='proc.0.n']"), "BINIDING");
const chipsAfter = await chips();
ckT("Pending refreshed: quantity and rate are no longer pending", !chipsAfter.some((t) => /POLYESTER|Polyester/.test(t) && /quantity|rate/.test(t)));
ckT("and the list card follows", !/12\/16 done · 4 pending/.test(await txt("#cI .pnd[data-pid='269']")));
ck("reading the card saved nothing by itself", [saves.length, DB[269]], [savesBefore, beforeRead]);

console.log("\nNo page errors");
ck("page errors", errs, []);
await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
