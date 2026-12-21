/* test-fair-costing-types.mjs - 21 Dec 2026
 * Real headless Edge on modules/fair-costing.html with a pretend server.
 * Checks: product type defaults, per-row wastage, size unit (cm / inch), per sqm in INR and USD,
 * the soft range hint, Print (page and list), Drafts (save, dashboard section, not counted as finished),
 * and the maths against 3 real Sourcewiz sheets (carpet, throw, cushion).
 * Run:  node server/test-fair-costing-types.mjs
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

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };
const ckT = (n, g) => ck(n, !!g, true);
const near = (n, g, w, tol = 0.02) => { const ok = Math.abs(g - w) <= tol; console.log((ok ? "  PASS  " : "  FAIL  ") + n + "  " + g + (ok ? "" : "   (wanted " + w + ")")); ok ? pass++ : fail++; };

const mk = (id, no, cat, extra = {}) => Object.assign({ id, lot: "HTX27 LOT 1", no, cat, img: "", n: 1, hasCard: false, rc: null, draft: false, steps: {} }, extra);
let ARTS = [mk(1, "RC-CAR25-1400", "CAR & RUG"), mk(2, "RC-THR25-0326", "THROW"), mk(3, "RC-CUS25-2377", "CUSHION"), mk(4, "RC-CAR25-9999", "CAR & RUG", { draft: true }),
  mk(5, "RC-CAR25-0001", "CAR & RUG", { steps: { sheet: { v: "yes", by: "x" } } })];
const SHEETS = {
  1: { cat: "Tufted Carpet", designer: "Mala", date: "2026-01-06", size: "160x230 cm", w: 160, l: 235, wt: 16.115, unit: "sqm",
    yarn: [{ n: "Wool", qty: 3.345, u: "kg", waste: 10, rate: 240 }, { n: "Viscose", qty: 8.4, u: "kg", waste: 10, rate: 275 }, { n: "BUKLE", qty: 0.895, u: "kg", waste: 10, rate: 245 }, { n: "Latex", qty: 3.76, u: "kg", waste: 0, rate: 180 }],
    proc: [{ n: "WEAVING", pcs: 1, u: "pc", rate: 515 }, { n: "BINDING", pcs: 1, u: "pc", rate: 84 }], fwd: 65, fwdBy: "sqm", oh: 35, margin: 0, fx: 86, final: "", notes: "", chk: {} },
  2: { cat: "Throw", designer: "Mala", date: "2026-01-08", size: "50X70 INCH", w: 134.62, l: 182.88, wt: 0.93, unit: "pc",
    yarn: [{ n: "2/20 COTTON NAT", qty: 0.114, u: "kg", waste: 5, rate: 185 }, { n: "COTTON BUKLEY", qty: 0.41, u: "kg", waste: 5, rate: 242 }, { n: "2/6 DYED", qty: 0.446, u: "kg", waste: 10, rate: 170 }],
    proc: [{ n: "WEAVING", pcs: 1, u: "pc", rate: 60 }, { n: "TASSEL", pcs: 4, u: "pc", rate: 1.1 }, { n: "STITCHING", pcs: 1, u: "pc", rate: 10 }, { n: "CLIPPING", pcs: 1, u: "pc", rate: 0 }, { n: "Handwork", pcs: 1, u: "pc", rate: 140 }], fwd: 65, fwdBy: "sqm", oh: 35, margin: 0, fx: 86, final: "", notes: "", chk: {} },
  3: { cat: "Cushion", designer: "Mala", date: "2026-01-03", size: "40x60 cm", w: 40, l: 60, wt: 0.552, unit: "pc",
    yarn: [{ n: "2/40 Cotton Nat", qty: 0.029, u: "kg", waste: 5, rate: 317 }, { n: "Cotton Flowe Boucle Nat", qty: 0.344, u: "kg", waste: 5, rate: 265 }, { n: "0.25mm Viscose ChenilleMarron", qty: 0.171, u: "kg", waste: 5, rate: 320 }],
    proc: [{ n: "Weaving", pcs: 1, u: "pc", rate: 38 }, { n: "Stitching", pcs: 1, u: "pc", rate: 15 }, { n: "Cliping & Finishing", pcs: 1, u: "pc", rate: 1.5 }, { n: "Zipper", pcs: 1, u: "pc", rate: 5 }], fwd: 1.3, fwdBy: "usd", oh: 35, margin: 0, fx: 86, final: "", notes: "", chk: {} },
};
ARTS.push(mk(6, "RC-CAR25-0600", "CAR & RUG", { hasCard: true }), mk(7, "RC-CAR25-0700", "CAR & RUG"), mk(8, "RC-CAR25-0800", "CAR & RUG"));
const mkSheet = (o) => Object.assign({ cat: "Carpet / Rug (pitloom, handloom)", designer: "", date: "2026-12-21", size: "", w: 160, l: 230, wt: 5.745, unit: "pc", yarn: [{ n: "Wool", qty: 1, u: "kg", waste: 0, rate: 100 }], proc: [], fwd: 65, fwdBy: "sqm", oh: 35, margin: 0, fx: 1, final: "", notes: "", chk: {} }, o);
SHEETS[6] = mkSheet({ proc: [{ n: "BINDING | pft", pcs: 1, u: "pc", rate: 3.4 }, { n: "BINDING | pmtr", pcs: 1, u: "pc", rate: 11.15 }, { n: "HEMMING | pmtr", pcs: 1, u: "pc", rate: 35 }, { n: "OLD SQM", pcs: 1, u: "sqm", rate: 10 }, { n: "OLD PIECE", pcs: 2, u: "pc", rate: 5 }, { n: "KG ROW | kg", pcs: 2, u: "pc", rate: 7 }] });
SHEETS[7] = mkSheet({ w: "", l: "", wt: "", proc: [{ n: "BINDING | pft", pcs: 1, u: "pc", rate: 3.4 }] });
SHEETS[8] = null;
// the real RC-CAR26-0443 draft, read from the database on 21 Dec 2026 (yarn quantity and rate empty, sample size empty)
ARTS.unshift(mk(9, "RC-CAR26-0443", "CAR & RUG", { draft: true, n: 4, hasCard: true }));
SHEETS[9] = { l: 230, w: 160, fx: 86, oh: 35, wt: 5.745, cat: "VDW", chk: {}, fwd: 65, date: "2026-12-21", proc: [{ n: "BINIDING | sqft", u: "pc", pcs: 1, rate: 3.5 }], size: "", unit: "sqm", yarn: [{ n: "POLYESTER | GREEN", u: "kg", qty: "", rate: "", waste: 10 }], final: "", fwdBy: "sqm", notes: "", margin: 0, designer: "MALA" };
const saves = [];
const reply = (b) => {
  switch (b.action) {
    case "state": return { ok: true, me: { name: "Tester", admin: true, cost: true, steps: ["shade", "photo", "photowiz", "sheet", "price", "pricewiz"] }, articles: ARTS, cats: ["CAR & RUG", "THROW", "CUSHION"], people: [], rcOn: false, staff: [], recent: [], fair: "HTX27" };
    case "sheetGet": return { ok: true, sheet: SHEETS[b.id] || null, rev: 1, card: b.id === 6 ? "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" : "", log: [] };
    case "cardRead": return { ok: true, card: "", read: { cat: "", designer: "", size: "", w: 160, l: 230, wt: 5.745, notes: "", yarn: [{ n: "Wool", qty: 1, u: "kg", waste: 10, rate: 240 }], proc: [{ n: "Binidng", pcs: 1, u: "pc", rate: 84 }, { n: "Weaving", pcs: 1, u: "pc", rate: 515 }], chk: {} } };
    case "rates": return { ok: true, rates: [] };
    case "sheetSave": { saves.push(b); const a = ARTS.find((x) => x.id === b.id); a.draft = b.kind === "draft"; if (b.kind === "send") a.steps.sheet = { v: "yes", by: "x" }; return { ok: true, article: a }; }
    default: return { ok: true };
  }
};

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.addInitScript(() => { window.__RC_SSO__ = { sessionToken: "t", fairCostingApi: "http://fc.test/api" }; window.print = () => { window.__print = document.getElementById("prt").innerText; }; });
await page.route("http://fc.test/**", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(reply(b)) }); });
await page.goto("file:///" + SRC.replace(/\\/g, "/"));
await page.waitForSelector(".stats");
const open = async (id) => { await page.reload(); await page.waitForSelector(".stats"); await page.click("[data-a=tab][data-k=cost]"); await page.waitForSelector("#cI"); await page.selectOption("#cFl", "all"); await page.click("#cI [data-a=cost][data-id='" + id + "']"); await page.waitForSelector("#cPrint"); };
const txt = (sel) => page.$eval(sel, (e) => e.textContent.trim());
const val = (sel) => page.$eval(sel, (e) => e.value);

console.log("\nDrafts on the dashboard");
ck("Drafts section shows count 2 (RC-CAR25-9999 and RC-CAR26-0443)", await txt(".dcount"), "2");
ckT("draft is listed with Open draft", (await page.$$eval("[data-a=cost]", (b) => b.map((x) => x.dataset.id))).includes("4"));
const sheetsStat = await page.$$eval(".stat", (b) => b.map((x) => x.innerText.replace(/\s+/g, " ")));
ckT("the draft is not in 'waiting for price approval' (only the sent one is)", sheetsStat.some((t) => /^1 Costings waiting for price approval/.test(t)));

console.log("\nCosting list: Print button on every item and Drafts filter");
await page.click("[data-a=tab][data-k=cost]");
await page.waitForSelector("#cI");
await page.selectOption("#cFl", "all");
ck("a Print button per article in the list", await page.$$eval("[data-a=cprint]", (b) => b.length), 9);
ckT("Drafts filter lists the draft", (await page.$$eval("#cFl option", (o) => o.map((x) => x.textContent))).some((t) => /Drafts \(2\)/.test(t)));
await page.click("[data-a=cprint][data-id='1']");
await page.waitForFunction(() => window.__print);
const lp = await page.evaluate(() => window.__print);
ckT("list Print builds the A4 sheet with the article", /RC-CAR25-1400/.test(lp) && /Cost total/i.test(lp));

console.log("\nCarpet sheet RC-CAR25-1400 (sheet total 7000.40, per sqm 1861.81, USD 21.65 at 86)");
await page.click("#cI [data-a=cost][data-id='1']");
await page.waitForSelector("#cPrint");
const tot = async () => (await page.$$eval(".sum dt", (d) => d.map((x) => [x.textContent, x.nextElementSibling.textContent])));
let rows = Object.fromEntries(await tot());
const n = (s) => parseFloat(String(s).replace(/[^0-9.]/g, ""));
near("cost total vs sheet", n(rows["Cost total per piece"]), 7000.40);
near("per sqm vs sheet", n(rows["Cost per sqm"]), 1861.81);
near("per sqm in $ (at fx 86)", n(rows["Cost per sqm in $"]), 21.65);
ckT("no range hint: 1,862 is inside 700-2,200 for a carpet", await page.$eval("#cHint", (e) => e.hidden));
ck("a saved free-text category ('Tufted Carpet') is only a suggestion: Hand-tufted, not chosen for you", [await page.$eval("select[data-pt] option:checked", (o) => o.textContent), /Suggested product type: Hand-tufted/.test(await txt(".note.hint"))], ["Choose…", true]);
ckT("Print inside the costing builds the sheet with yarn + process + per sqm", await (async () => { await page.click("#cPrint"); const p = await page.evaluate(() => window.__print); return /Wool/.test(p) && /WEAVING/.test(p) && /Per sqm, rupees/.test(p) && /Per sqm, dollars/.test(p) && /Overhead 35%/.test(p); })());

console.log("\nThrow sheet RC-THR25-0326 (sheet 606.06 used inches as cm; maths done properly)");
await open(2);
rows = Object.fromEntries(await tot());
const thrTot = n(rows["Cost total per piece"]);
console.log("      throw total now " + thrTot + " vs sheet 606.06 = difference " + (thrTot - 606.06).toFixed(2) + " (" + ((thrTot / 606.06 - 1) * 100).toFixed(1) + "%)");
near("throw total = yarn+process+forwarding on 2.46 sqm, x1.35", thrTot, (209.7275 + 214.4 + 65 * (134.62 * 182.88 / 10000)) * 1.35, 0.05);
ckT("throw per sqm is inside the soft range (no hint)", await page.$eval("#cHint", (e) => e.hidden));
ck("size unit select defaults to cm", await val("select[data-su]"), "cm");
ck("width shown in cm", await val("[data-p=w]"), "134.62");
await page.selectOption("select[data-su]", "in");
ck("width in inches (134.62 cm = 53 in)", await val("[data-p=w]"), "53");
ck("length in inches", await val("[data-p=l]"), "72");
await page.fill("[data-p=w]", "50"); await page.fill("[data-p=l]", "70");
ck("typing 50 x 70 inch stores 127 x 177.8 cm", await page.evaluate(() => { const w = document.querySelector("[data-p=w]"); return w.value; }), "50");
rows = Object.fromEntries(await tot());
near("area now 127 x 177.8 cm: forwarding raises the total", n(rows["Cost total per piece"]), (209.7275 + 214.4 + 65 * (127 * 177.8 / 10000)) * 1.35, 0.05);
await page.selectOption("select[data-su]", "cm");
ck("back to cm shows 127", await val("[data-p=w]"), "127");

console.log("\nCushion sheet RC-CUS25-2377 (sheet total 451.07)");
await open(3);
rows = Object.fromEntries(await tot());
near("cushion total vs sheet", n(rows["Cost total per piece"]), 451.07, 0.05);
ckT("cushion shows per piece in $ and no per sqm rows", await page.evaluate(() => { const v = (s) => [...document.querySelectorAll('[data-r="' + s + '"]')].every((e) => e.style.display === "none"); return v("sqm") && ![...document.querySelectorAll('[data-r="pc"]')].some((e) => e.style.display === "none"); }));
near("per piece in $ at fx 86", n(rows["Cost per piece in $"]), 451.07 / 86, 0.02);
ckT("cushion 451 is inside 230-550: no hint", await page.$eval("#cHint", (e) => e.hidden));

console.log("\nNew costing: type defaults, per-row wastage, hint");
await open(4);
ck("new carpet defaults: forwarding 65", await val("[data-p=fwd]"), "65");
ck("overhead 35", await val("[data-p=oh]"), "35");
ck("margin 0", await val("[data-p=margin]"), "0");
ck("USD rate 95", await val("[data-p=fx]"), "95");
await page.selectOption("select[data-pt]", "bathmat");
ck("Bathmat forwarding 55", await val("[data-p=fwd]"), "55");
ck("Bathmat first row wastage 10", await val("[data-p='yarn.0.waste']"), "10");
await page.selectOption("select[data-pt]", "cushion");
ck("Cushion forwarding 1.3 $ per piece", [await val("[data-p=fwd]"), await val("[data-p=fwdBy]")].join("|"), "1.3|usd");
ck("Cushion yarn wastage 5", await val("[data-p='yarn.0.waste']"), "5");
await page.fill("[data-p='yarn.0.n']", "Cotton fabric");
ck("typing 'fabric' makes cushion wastage 0", await val("[data-p='yarn.0.waste']"), "0");
await page.fill("[data-p='yarn.0.n']", "Cotton warp");
ck("typing 'warp' makes wastage 3", await val("[data-p='yarn.0.waste']"), "3");
await page.fill("[data-p='yarn.0.waste']", "7");
await page.fill("[data-p='yarn.0.n']", "Latex");
ck("a typed 7 is NOT overwritten by a name change", await val("[data-p='yarn.0.waste']"), "7");
await page.click("[data-ad=yarn]");
await page.fill("[data-p='yarn.1.n']", "Latex");
ck("a new row named Latex gets wastage 0", await val("[data-p='yarn.1.waste']"), "0");
await page.fill("[data-p='yarn.0.n']", "Wool");
await page.selectOption("select[data-pt]", "carpet");
ck("Carpet: RUG not in the number, forwarding 65", await val("[data-p=fwd]"), "65");
ck("Carpet wastage 10 (rows reset on type change)", await val("[data-p='yarn.0.waste']"), "10");
ck("Latex row stays 0 after type change", await val("[data-p='yarn.1.waste']"), "0");
// out-of-range hint
await page.fill("[data-p=w]", "100"); await page.fill("[data-p=l]", "100");
await page.fill("[data-p='yarn.0.qty']", "1"); await page.fill("[data-p='yarn.0.rate']", "100");
await page.fill("[data-p='yarn.1.qty']", "1"); await page.fill("[data-p='yarn.1.rate']", "10");
await page.fill("[data-p='proc.0.rate']", "20");
ckT("cheap carpet below 700 per sqm shows the soft hint", !(await page.$eval("#cHint", (e) => e.hidden)));
ckT("hint says it is only a hint and is not an alert", await page.$eval("#cHint", (e) => /Just a hint/.test(e.textContent) && !e.getAttribute("role")));
await page.fill("[data-p='proc.0.rate']", "600");
ckT("a normal price hides the hint again", await page.$eval("#cHint", (e) => e.hidden));

console.log("\nDraft save");
await page.click("[data-sv=draft]");
await page.waitForFunction(() => /draft saved/.test(document.getElementById("toast").textContent));
ck("sheetSave was sent with kind draft", saves.at(-1).kind, "draft");
ckT("saved sheet carries the product type in cat", /Carpet/.test(saves.at(-1).sheet.cat));
ckT("saved sheet carries nothing extra the server would drop (no private fields)", !JSON.stringify(saves.at(-1).sheet).includes("_aw"));

console.log("\nPerimeter units, Total sqm and GSM (160 x 230 cm, 5.745 kg)");
await open(6);
ck("Total sqm box 3.68", await val("#cSq"), "3.68");
ck("GSM box about 1561", await val("#cGsm"), "1561");
ckT("both boxes are read-only", (await page.$eval("#cSq", (e) => e.readOnly)) && (await page.$eval("#cGsm", (e) => e.readOnly)));
const amts = await page.$$eval("[data-o^='procs.']", (e) => e.map((x) => parseFloat(x.textContent.replace(/[^0-9.]/g, ""))));
near("Binding Rs 3.4 per ft = Rs 87", amts[0], 87, 0.5);
near("Binding Rs 11.15 per mtr = Rs 87", amts[1], 87, 0.5);
near("Hemming Rs 35 per mtr = Rs 273", amts[2], 273, 0.01);
near("old 'sqm' unit still area x rate (3.68 x 10)", amts[3], 36.8, 0.01);
near("old 'piece' unit still pcs x rate (2 x 5)", amts[4], 10, 0.01);
near("old 'kg' tag still pcs x rate (2 x 7)", amts[5], 14, 0.01);
ck("new units are named in the select", await page.$$eval("[data-p='proc.0.u'] option", (o) => o.map((x) => x.textContent).slice(-2)), ["mtr (perimeter)", "ft (perimeter)"]);
await page.fill("[data-p=w]", "320");
near("area changes live: Total sqm", parseFloat(await val("#cSq")), 7.36, 0.001);
await page.fill("[data-p=wt]", "");
ck("GSM blank when weight is missing", await val("#cGsm"), "");
await page.fill("[data-p=w]", "160"); await page.fill("[data-p=wt]", "5.745");

// client total == server total: the server calc() is cut out of the TS file and run as it ships
const serverCalc = (() => {
  const src = fs.readFileSync(path.join(__dirname, "faircosting-api.index.ts"), "utf8");
  const i = src.indexOf("function calc(c: any) {"), j = src.indexOf("const txt = ");
  const body = src.slice(i, j).replace(/:\s*(any|number)\b/g, "");
  return new Function("const num = (v) => (v === '' || v == null || isNaN(v) ? 0 : +v), r2 = (v) => Math.round(v * 100) / 100;\n" + body + "\nreturn calc;")();
})();
const clientTxt = await txt("#cUsd");
const cUsd = parseFloat(clientTxt.replace(/[^0-9.]/g, ""));
const sv = serverCalc(SHEETS[6]);
near("client price == server price for the same costing (fx 1, per piece)", cUsd, sv.final, 0.005);
console.log("      client " + clientTxt + " | server " + sv.final);
for (const [name, sh] of [["carpet", SHEETS[1]], ["throw", SHEETS[2]], ["cushion", SHEETS[3]]]) {
  ckT("server calc runs for " + name, typeof serverCalc(Object.assign({}, sh, { fx: 1, unit: "pc" })).final === "number");
}
ckT("server says needs size when a perimeter row has no size", serverCalc(SHEETS[7]).needArea === true);
const perimOnly = (w, l, rate, tag) => serverCalc(mkSheet({ w, l, yarn: [{ n: "", qty: 0, u: "kg", waste: 0, rate: 0 }], proc: [{ n: "B | " + tag, pcs: 1, u: "pc", rate }], fwd: 0, fwdBy: "pc", oh: 0 })).final;
near("server: 160x230, Rs 3.4 per ft = 87", perimOnly(160, 230, 3.4, "pft"), 87, 0.1);
near("server: 160x230, Rs 11.15 per mtr = 87", perimOnly(160, 230, 11.15, "pmtr"), 87, 0.1);
near("server: 160x230, Rs 35 per mtr = 273", perimOnly(160, 230, 35, "pmtr"), 273, 0.01);

console.log("\nNo size: perimeter row shows 0 and 'enter size'");
await open(7);
ckT("amount cell says enter size", /enter size/.test(await txt("[data-o='procs.0']")));

console.log("\nNew carpet costing has a BINDING row (ft perimeter, 3.4)");
await open(8);
ck("second process row is BINDING", await val("[data-p='proc.1.n']"), "BINDING");
ck("its unit is ft (perimeter)", await val("[data-p='proc.1.u']"), "pft");
ck("its rate is 3.4", await val("[data-p='proc.1.rate']"), "3.4");
await page.click("[data-ad=proc]");
await page.fill("[data-p='proc.2.n']", "Hemming");
ck("typing Hemming on a rug preselects ft (perimeter)", await val("[data-p='proc.2.u']"), "pft");
ck("and the default rate 3.4", await val("[data-p='proc.2.rate']"), "3.4");
await page.selectOption("select[data-pt]", "throw");
await page.click("[data-ad=proc]");
await page.fill("[data-p='proc.3.n']", "Hemming");
ck("on a throw nothing is preselected (rugs only)", await val("[data-p='proc.3.u']"), "pc");

console.log("\nCard read fixes the BINIDING typo");
await open(6);
await page.click("#cSaved");
await page.waitForFunction(() => /Shade card read/.test(document.getElementById("toast").textContent));
ck("Binidng is shown as BINDING", await val("[data-p='proc.0.n']"), "BINDING");
ck("other rows keep their names", await val("[data-p='proc.1.n']"), "Weaving");

console.log("\nPending list (RC-CAR26-0443, the real draft: yarn quantity and rate empty, sample size empty)");
await page.reload(); await page.waitForSelector(".stats");
await page.waitForFunction(() => /pending in all/.test(document.querySelector(".dcount")?.parentElement.textContent || ""));
ckT("dashboard shows the total of pending items (10 + 4 = 14)", /14 pending in all/.test(await page.$eval(".dcount", (e) => e.parentElement.textContent)));
const feed = await page.$$eval(".feed li", (l) => l.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
ckT("dashboard lists RC-CAR25-9999 with 10 pending, most pending first", /^RC-CAR25-9999.*10 pending/.test(feed[0]) && /^RC-CAR26-0443.*4 pending/.test(feed[1]));
await open(9);
const topChips = await page.$$eval("#cPendTop .pchip", (b) => b.map((x) => x.textContent));
const footChips = await page.$$eval("#cMiss .pchip", (b) => b.map((x) => x.textContent));
ck("top chips: quantity and rate on the POLYESTER row, sample size, product type", topChips.sort(), ["POLYESTER: quantity missing", "POLYESTER: rate missing", "Product type: not chosen", "Sample size: missing"]);
ck("the bottom text is the same list", footChips.sort(), topChips);
ck("opening a saved costing changes nothing: the typo BINIDING and the sqft tag stay as saved", [await val("[data-p='proc.0.n']"), await val("[data-p='proc.0.u']")], ["BINIDING", "sqft"]);
ckT("Finalise is disabled while anything is pending", await page.$eval("[data-sv=send]", (b) => b.disabled));
ckT("Save draft still works", !(await page.$eval("[data-sv=draft]", (b) => b.disabled)));
ckT("the left list card says 12/16 done and 4 pending", /12\/16 done · 4 pending/.test(await txt("#cI .pnd[data-pid='9']")));
await page.click("#cPendTop .pchip:has-text('POLYESTER: rate missing')");
ckT("clicking the chip highlights the rate box in yellow and focuses it", await page.$eval("[data-p='yarn.0.rate']", (e) => e.classList.contains("hl") && document.activeElement === e && getComputedStyle(e).backgroundColor === "rgb(255, 243, 163)"));
await page.fill("[data-p='yarn.0.rate']", "120");
ck("typing the rate removes its chip", (await page.$$eval("#cPendTop .pchip", (b) => b.map((x) => x.textContent))).includes("POLYESTER: rate missing"), false);
ckT("and the list card follows live (13/16, 3 pending)", /13\/16 done · 3 pending/.test(await txt("#cI .pnd[data-pid='9']")));
await page.fill("[data-p='yarn.0.qty']", "5");
await page.fill("[data-p='size']", "160x230 cm");
ckT("Finalise is still disabled while the product type is not chosen", await page.$eval("[data-sv=send]", (b) => b.disabled));
await page.selectOption("select[data-pt]", "carpet");
ckT("with nothing pending a green Ready to finalise badge shows at the top", /Ready to finalise/.test(await txt("#cPendTop")) && await page.$eval("#cPendTop .st", (e) => e.classList.contains("yes")));
ckT("and at the bottom", /Ready to finalise/.test(await txt("#cMiss")));
ckT("Finalise is enabled", !(await page.$eval("[data-sv=send]", (b) => b.disabled)));
ckT("the list card says Ready to finalise", /16\/16 done · Ready to finalise/.test(await txt("#cI .pnd[data-pid='9']")));
await page.fill("[data-p='yarn.0.qty']", "");
ckT("emptying a value brings the chip back and disables Finalise again", await page.$eval("[data-sv=send]", (b) => b.disabled) && (await page.$$eval("#cPendTop .pchip", (b) => b.length)) === 1);
await page.fill("[data-p='yarn.0.qty']", "5");
console.log("\nDrafts list: sort 'Most pending first' and per-card progress");
await page.reload(); await page.waitForSelector(".stats");
await page.click("[data-a=tab][data-k=cost]"); await page.waitForSelector("#cI");
await page.selectOption("#cFl", "draft");
ckT("the sort box shows only for drafts", !(await page.$eval("#cSo", (e) => e.hidden)));
await page.waitForFunction(() => document.querySelectorAll("#cI .pnd").length === 2 && !/checking/.test(document.getElementById("cI").textContent));
ck("newest first keeps the list order", await page.$$eval("#cI .item b", (b) => b.map((x) => x.textContent)), ["RC-CAR26-0443", "RC-CAR25-9999"]);
await page.selectOption("#cSo", "pend");
ck("Most pending first puts the 10-pending draft on top", await page.$$eval("#cI .item b", (b) => b.map((x) => x.textContent)), ["RC-CAR25-9999", "RC-CAR26-0443"]);
ckT("each draft card has a progress bar and an x/y done count", (await page.$$eval("#cI .pnd", (p) => p.map((x) => /\d+\/\d+ done/.test(x.textContent) && !!x.querySelector(".pb em")))).every(Boolean));
await page.selectOption("#cFl", "all");
ckT("the sort box hides again for other lists", await page.$eval("#cSo", (e) => e.hidden));

console.log("\nNo page errors");
ck("page errors", errs, []);
await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
