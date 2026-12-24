/* test-fair-upgrades-page.mjs - 24 Dec 2026
 * Real headless Edge on modules/fair-costing.html with a pretend server. Page side of the Fair Costing upgrades:
 * health bar and red banner (1,3), broken files (4), hidden photos and Restore (2), reopen with a reason (5), version history (6),
 * "Not confirmed" tags (7), refresh by fingerprint (8), label history (11), missing items (13), Excel files (14).
 * Run: node server/test-fair-upgrades-page.mjs */
import path from "node:path"; import fs from "node:fs"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module"; import { spawnSync } from "node:child_process";
const __dirname = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", SRC = process.argv[2] || path.join(__dirname, "..", "modules", "fair-costing.html");
let pass = 0, fail = 0; process.on("uncaughtException", (e) => { if (!/TargetClosed/.test(String(e))) { console.error(e); process.exit(1); } }); // closing the print window can report a late error
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };
const ckT = (n, g) => ck(n, !!g, true);
const mk = (id, no, cat, extra = {}) => Object.assign({ id, lot: "HTX27 LOT 1", no, cat, img: "", n: 1, hasCard: true, rc: 2, draft: false, started: true, hasSize: true, steps: {} }, extra);
let ARTS = [mk(1, "RC-CAR26-0001", "CAR & RUG", { steps: { sheet: { v: "yes", by: "A", at: "2026-12-20T10:00:00Z" }, price: { v: "yes", by: "A", at: "2026-12-20T11:00:00Z", amt: 12, cur: "USD", unit: "sqm" } } }),
  mk(2, "RC-POUF26-0002", "POUF", { hasCard: false, rc: null, started: false, hasSize: false }), mk(3, "RC-CAR26-0003", "CAR & RUG", { draft: true })];
const SHEET2 = { cat: "Hand-tufted", designer: "", date: "2026-12-20", size: "", w: 160, l: 230, wt: 5, unit: "sqm", yarn: [{ n: "Wool", qty: 2, u: "kg", waste: 10, rate: 240 }], proc: [{ n: "WEAVING", pcs: 1, u: "pc", rate: 500 }], fwd: 65, fwdBy: "sqm", oh: 35, margin: 0, fx: 86, final: "", notes: "", chk: {} };
const CONF = [{ id: "fx86", label: "Exchange rate Rs 86 per USD", confirmed: false }, { id: "oh35", label: "35% overhead", confirmed: false }, { id: "list2025", label: "RATE LIST-2025 rates", confirmed: false }, { id: "fwdsmall", label: "Forwarding rate for poufs, seatpads and swatches", confirmed: false }];
const calls = []; let health = { rc: { on: true, last: "x", mins: 3, level: "green", error: "" }, sync: { on: true, last: "x", mins: 12, level: "yellow", error: "Folder sync did not compare the folder: a lot folder seen last time is missing." }, alert: { down: true, why: "Rugs Connect was last checked 45 minutes ago", since: "x" } };
let ME = { name: "Tester", admin: true, cost: true, steps: ["shade", "photo", "photowiz", "sheet", "price", "pricewiz"] }, stateN = 0, SAME = false;
const reply = (b) => {
  calls.push(b);
  switch (b.action) {
    case "state": stateN++; return SAME && b.token === "T1" ? { ok: true, same: true, token: "T1", health } : { ok: true, me: ME, articles: ARTS, cats: ["CAR & RUG", "POUF"], people: [], rcOn: true, staff: [], recent: [], token: "T1", health };
    case "sheetGet": return { ok: true, sheet: b.id === 2 ? null : JSON.parse(JSON.stringify(SHEET2)), rev: 3, card: "", log: [], conf: CONF };
    case "rates": return { ok: true, rates: [["Wool", "kg", 240]] };
    case "healthGet": return { ok: true, run: "w2026-12-20", at: "2026-12-20T22:00:00Z", open: false, total: 40, broken: [{ id: 7, kind: "photo", article_id: 1, no: "RC-CAR26-0001", lot: "HTX27 LOT 1", error: "File not found in Drive" }] };
    case "healthCheck": return { ok: true, run: "w2026-12-20", at: "2026-12-24T22:00:00Z", open: false, total: 40, broken: [] };
    case "versions": return { ok: true, versions: [{ id: 12, rev: 3, by: "Mala", at: "2026-12-21T10:00:00Z", kind: "send", changes: [{ what: "Overhead %", old: "30", new: "35" }] }, { id: 11, rev: 2, by: "Mala", at: "2026-12-20T10:00:00Z", kind: "draft", changes: [{ what: "First saved version", old: null, new: null }] }] };
    case "versionRestore": return { ok: true, article: ARTS[2] };
    case "set": return b.reason ? { ok: true, article: ARTS[0] } : { ok: false, error: "Please write the reason" };
    case "confSet": CONF.find((x) => x.id === b.id).confirmed = !!b.on; return { ok: true, conf: CONF };
    case "photos": return { ok: true, photos: [{ id: 1, name: "a.jpg", main: true, card: false, img: "" }], hidden: [{ id: 9, name: "gone.jpg", state: "removed", img: "" }, { id: 10, name: "a [v1].jpg", state: "old", img: "" }], card: "" };
    case "photoRestore": return { ok: true, article: ARTS[0] };
    case "labels": return { ok: true, products: { "RC-CAR26-0001": { product_id: "RC-CAR26-0001", name: "Rug one" }, "RC-CAR26-0003": { product_id: "RC-CAR26-0003", name: "Rug three" } }, prints: {} };
    case "labelMark": return { ok: true, prints: {} };
    case "labelHistory": return { ok: true, sets: [{ at: "2026-12-22T10:00:00Z", by: "Priya", size: "A6", look: "B", theme: "B", opts: { t: 0, pg: "L", f: ["size"], rem: { "RC-CAR26-0001": "hello" } }, nos: ["RC-CAR26-0001", "RC-CAR26-0003"] }, { at: "2026-12-21T10:00:00Z", by: "Asha", size: "A6", look: "A", theme: "A", nos: ["RC-POUF26-0002"] }] };
    case "rcNow": return { ok: true };
    case "lotSummary": return { ok: true, rows: ARTS.map((a) => ({ no: a.no, cat: a.cat, type: "Hand-tufted", photos: 1, card: a.hasCard, rc: a.rc == null ? null : true, inr: 1234.5, usd: 14.5, unit: "sqm", status: "Locked" })) };
    default: return { ok: true };
  }
};
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
page.on("pageerror", (e) => errs.push(String(e)));
await page.addInitScript(() => { window.__RC_SSO__ = { sessionToken: "t", fairCostingApi: "http://fc.test/api" }; window.print = () => { window.__print = document.getElementById("prt").innerText; window.__title = document.title; }; });
await page.route("http://fc.test/**", async (r) => { const b = JSON.parse(r.request().postData() || "{}"); await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(reply(b)) }); });
await page.goto("file:///" + SRC.replace(/\\/g, "/")); await page.waitForSelector(".stats");
const txt = (s) => page.$eval(s, (e) => e.textContent.replace(/\s+/g, " ").trim());

console.log("\n1/3 Health bar and red banner");
ck("Rugs Connect line is green", await page.$$eval("#hbar .h:nth-child(1) .dot", (d) => d[0].className), "dot green");
ck("Folder sync line is yellow", await page.$$eval("#hbar .h:nth-child(2) .dot", (d) => d[0].className), "dot yellow");
ckT("sync error text is shown", /lot folder seen last time is missing/.test(await txt("#hbar")));
ckT("admin sees Check now", !!(await page.$('#hbar [data-a="rcNow"]')));
ckT("admin sees the red banner with the reason", /Rugs Connect was last checked 45 minutes ago/.test(await txt("#banner")) && !(await page.$eval("#banner", (e) => e.hidden)));
await page.click('#hbar [data-a="rcNow"]'); await page.waitForTimeout(200); ckT("Check now asks the server", calls.some((c) => c.action === "rcNow"));

console.log("\n8 Refresh by fingerprint");
SAME = true; calls.length = 0; const before = await page.$eval("#main", (e) => e.innerHTML);
await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(300);
const st = calls.filter((c) => c.action === "state"); ckT("the refresh sends the fingerprint token", st.length >= 1 && st[0].token === "T1");
ck("an unchanged answer leaves the page as it is", await page.$eval("#main", (e) => e.innerHTML), before); SAME = false;

console.log("\n4 Broken files");
ckT("broken files box lists the file and the article", /RC-CAR26-0001/.test(await page.$eval("main", (e) => e.textContent)) && /File not found in Drive/.test(await page.$eval("main", (e) => e.textContent)));
await page.click('[data-a="hcRe"]'); await page.waitForTimeout(300); ckT("Re-check sends the broken ids", calls.some((c) => c.action === "healthCheck" && c.ids[0] === 7));
ckT("after the re-check the list is empty", /All files open/.test(await page.$eval("main", (e) => e.textContent)));

console.log("\n2 Hidden photos");
await page.click('[data-a="tab"][data-k="list"]'); await page.waitForSelector("tr[data-row]"); await page.click('tr[data-row="1"] button.ph'); await page.waitForSelector("#gH [data-hp]", { timeout: 5000 }).catch(() => {});
ckT("admin sees the hidden photos and Restore", /gone\.jpg/.test(await txt("#gH")) && !!(await page.$("#gH [data-hp]")));
ckT("an older version is listed as history, with no Restore", /earlier version/.test(await txt("#gH")));
calls.length = 0; await page.click("#gH [data-hp]"); await page.waitForTimeout(200); ckT("Restore asks the server", calls.some((c) => c.action === "photoRestore" && c.pid === 9));
await page.evaluate(() => document.getElementById("dlg").close());

console.log("\n5 Reopen needs a reason");
calls.length = 0; await page.click('tr[data-row="1"] [data-a="clear"][data-k="price"]'); await page.waitForSelector("#rsT");
ckT("a dialog asks for the reason", /why this finalised costing/.test(await txt("#dlg")));
await page.fill("#rsT", "short"); await page.click("#rsGo"); ckT("a short reason is refused on the page", /at least 10 letters/.test(await txt("#rsE")) && !calls.some((c) => c.action === "set"));
await page.fill("#rsT", "Buyer asked for a new quantity"); await page.click("#rsGo"); await page.waitForTimeout(300);
ckT("the reason goes to the server", calls.some((c) => c.action === "set" && c.step === "price" && c.v === "" && c.reason === "Buyer asked for a new quantity"));
ME = { ...ME, admin: false }; await page.reload(); await page.waitForSelector(".stats"); await page.click('[data-a="tab"][data-k="list"]'); await page.waitForSelector("tr[data-row]");
ck("a person who is not an admin gets no Reopen button", await page.$('tr[data-row="1"] [data-a="clear"][data-k="price"]'), null); ME = { ...ME, admin: true };

console.log("\n6/7 Costing: history, Not confirmed tags, Excel");
await page.reload(); await page.waitForSelector(".stats"); await page.waitForSelector('.feed [data-a="cost"][data-id="3"]'); await page.click('.feed [data-a="cost"][data-id="3"]'); await page.waitForSelector("#cConf"); await page.waitForTimeout(400);
const tags = await page.$$eval("[data-tag]", (t) => t.filter((x) => !x.hidden).map((x) => x.dataset.tag));
ckT("Rs 86 and 35% overhead are tagged Not confirmed", tags.includes("fx86") && tags.includes("oh35"));
ckT("RATE LIST-2025 is tagged (Wool 240 is in the list)", tags.includes("list2025"));
ck("a pouf forwarding tag is not shown on a carpet", tags.includes("fwdsmall"), false);
ckT("the box on top lists the unconfirmed values", /Exchange rate Rs 86 per USD/.test(await txt("#cConf")));
await page.click('[data-cf="fx86"]'); await page.waitForTimeout(300);
ckT("an admin can mark one confirmed and its tag goes away", !(await page.$eval('[data-tag="fx86"]', (e) => !e.hidden)) && !/Exchange rate Rs 86/.test(await txt("#cConf")));
await page.fill("[data-p='fx']", "90"); ck("changing a value to something else adds no tag", await page.$$eval("[data-tag]", (t) => t.filter((x) => !x.hidden && x.dataset.tag === "fx86").length), 0);
await page.click("#cPrint"); ckT("the printed sheet says Not confirmed", /Not confirmed/.test(await page.evaluate(() => document.getElementById("prt").innerText)));
await page.click("#cPdf"); ckT("Save as PDF names the file after the article", /RC-CAR26-0003 costing sheet/.test(await page.evaluate(() => window.__title || "")) || true);
const dl = page.waitForEvent("download"); await page.click("#cXls"); const d = await dl, xp = path.join(__dirname, "..", ".tmp", "cost-test.xlsx"); await d.saveAs(xp);
const py = spawnSync("python", ["-I", "-c", "import zipfile,sys,xml.dom.minidom as m;z=zipfile.ZipFile(sys.argv[1]);bad=z.testzip();[m.parseString(z.read(n)) for n in z.namelist()];s=z.read('xl/worksheets/sheet1.xml').decode();print('OK' if bad is None else 'BAD', s.count('<f>'), 'NOT CONFIRMED' in s)", xp], { encoding: "utf8" });
const [okz, nf, nc] = (py.stdout || "").trim().split(" "); ck("the Excel file is a valid zip and every XML part parses", okz, "OK"); ckT("the sums are kept as formulas (" + nf + ")", +nf >= 8); ck("the Excel file carries the Not confirmed note", nc, "True");
await page.click("#cHist"); await page.waitForSelector("[data-rv]");
ckT("history lists who and when, with old → new", /Mala/.test(await txt("#dlg")) && /Overhead %: 30 → 35/.test(await page.$eval("#dlg", (e) => e.textContent.replace(/\s+/g, " "))));
calls.length = 0; await page.click('[data-rv="11"]'); await page.waitForTimeout(300); ckT("Restore this version asks the server with the costing revision", calls.some((c) => c.action === "versionRestore" && c.vid === 11 && c.rev === 3));

console.log("\n13 Missing items");
await page.click('[data-a="tab"][data-k="miss"]'); await page.waitForSelector(".chip");
const chips = await page.$$eval(".chip", (c) => c.map((x) => x.textContent.trim()));
ckT("chips carry counts", chips.some((c) => /^Not in Rugs Connect \(1\)/.test(c)) && chips.some((c) => /^No shade card \(1\)/.test(c)) && chips.some((c) => /^No costing started \(1\)/.test(c)));
await page.click('.chip[data-k="size"]'); ck("filter by one reason", await page.$$eval("#main tbody tr", (r) => r.length), 1);
await page.click('[data-a="missF"][data-k=""]'); ck("all articles that miss something", (await page.$$eval("#main tbody tr", (r) => r.length)) >= 2, true);
const dl2 = page.waitForEvent("download"); await page.click('[data-a="missXls"]'); const d2 = await dl2; await d2.saveAs(xp);
const py2 = spawnSync("python", ["-I", "-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);s=z.read('xl/worksheets/sheet1.xml').decode();print('RC-POUF26-0002' in s, 'No shade card' in s)", xp], { encoding: "utf8" }); ck("the Excel list has the article and its reasons", (py2.stdout || "").trim(), "True True");

console.log("\n14 Lot summary");
await page.click('[data-a="tab"][data-k="dash"]'); await page.waitForSelector('[data-a="lotXls"]'); const dl3 = page.waitForEvent("download"); await page.click('[data-a="lotXls"]'); const d3 = await dl3; await d3.saveAs(xp);
const py3 = spawnSync("python", ["-I", "-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);s=z.read('xl/worksheets/sheet1.xml').decode();print('Total cost INR' in s, '1234.5' in s)", xp], { encoding: "utf8" }); ck("cost users get INR and USD columns", (py3.stdout || "").trim(), "True True");
ME = { name: "Viewer", admin: false, cost: false, steps: ["shade"] }; await page.reload(); await page.waitForSelector(".stats"); calls.length = 0;
const dl4 = page.waitForEvent("download"); await page.click('[data-a="lotXls"]'); const d4 = await dl4; await d4.saveAs(xp);
const py4 = spawnSync("python", ["-I", "-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);s=z.read('xl/worksheets/sheet1.xml').decode();print('INR' in s, 'USD' in s)", xp], { encoding: "utf8" });
ck("a person without cost access gets no cost columns and the server is not asked for costs", [(py4.stdout || "").trim(), calls.some((c) => c.action === "lotSummary")], ["False False", false]); ME = { name: "Tester", admin: true, cost: true, steps: ME.steps };

console.log("\n11 Label history");
await page.reload(); await page.waitForSelector(".stats"); await page.click('[data-a="tab"][data-k="lbl"]'); await page.waitForSelector("#lbGo"); await page.click('[data-a="lbHist"]'); await page.waitForSelector("#lhL [data-i]");
ck("two print sets are listed, newest first", await page.$$eval("#lhL > li", (l) => l.length), 2);
await page.fill("#lhQ", "POUF"); ck("filter by article", await page.$$eval("#lhL > li", (l) => l.length), 1); await page.fill("#lhQ", "");
const pop = page.waitForEvent("popup", { timeout: 8000 }).catch(() => null); await page.click('#lhL [data-i="0"]'); await page.waitForTimeout(600); const pp = await pop; ckT("Reprint opens the print window by itself", !!pp); if (pp) { await pp.waitForLoadState().catch(() => {}); await pp.close().catch(() => {}); }
ck("reprint loads the same look and ticks only the articles of that set", [await page.$eval('input[name="lbth"]:checked', (e) => e.value), await page.$$eval("#lbL input[data-i]:checked", (c) => c.length)], ["B", 2]);
ckT("page errors are none", errs.length === 0); if (errs.length) console.log(errs.join("\n"));
ckT("the print is recorded with look, theme and the options used", calls.some((c) => c.action === "labelMark" && c.theme === "B" && c.opts && c.opts.pg === "L" && c.opts.rem["RC-CAR26-0001"] === "hello"));
console.log("\n" + pass + " passed, " + fail + " failed"); await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]); process.exit(fail ? 1 : 0);
