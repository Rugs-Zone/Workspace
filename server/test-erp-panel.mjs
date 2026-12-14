// 14 Dec 2026: "🔌 Connect ERP API" panel in real headless Edge, with a stand-in for buyer-orders-api
// (the real server logic is tested separately in node; a live call needs a real admin sign-in).
// Checks: renders, Test connection shows status / rows / fields / first 3 rows, auto-suggest maps by name,
// the key is never put back into the page (only "•••• saved" + Replace), Sync now result, compare table,
// source switch to ERP, no page errors, phone width without sideways scroll. Also the index.html wiring.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const VIEW = fs.readFileSync(path.join(__dirname, "erp-panel.view.js"), "utf8");
const IDX = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log("FAIL", m); } };

// wiring in index.html
t(IDX.includes("/*__rcerp_start*/") && IDX.includes("window.RCErp = (function"), "panel inside index.html");
t(IDX.includes('id="boErpBtn"') && IDX.includes('canManageModule("buyerorder")'), "dashboard button, gated");
t(IDX.includes('["erpapi", "🔌 ERP API"]') && IDX.includes("erpapi: baErpApi"), "Buyer Admin tab");
t(IDX.includes("/*__rcerp_warn*/"), "dashboard ERP warning");

const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><div id="p"></div><script>
window.CALLS = [];
var CFG = { url: "", method: "GET", auth_type: "none", params: {}, paging: "none", rows_path: null, mapping: {}, interval_min: 15, source: "sheets", last_ok_at: null, last_error: null, secret_saved: { key: false, token: false, pass: false } };
var FIELDS = [["buyer_code","Buyer code *"],["so_no","SO / IO no. *"],["po_no","Buyer PO no."],["line_no","Line no."],["sku","Style / SKU"],["description","Description"],["qty","Qty"],["unit","Unit"],["value","Value"],["order_date","Order date"],["ship_date","Ship date"],["shipped_qty","Shipped qty"],["status","Status"],["stage_yarn","Stage: yarn / fabric"],["stage_dyeing","Stage: dyeing"],["stage_weaving","Stage: weaving / tufting"],["stage_stitching","Stage: stitching"],["stage_latexing","Stage: latexing"],["stage_packing","Stage: packing"]];
var SECRET = null;
window.fetch = function (u, o) {
  var b = JSON.parse(o.body); window.CALLS.push(b);
  var d;
  if (b.action === "boErpGet") d = { config: CFG, fields: FIELDS, log: CFG.last_ok_at ? [{ at: CFG.last_ok_at, by: "EMP1", ok: true, pages: 2, fetched: 3, upserted: 3, removed: 0, ms: 1200 }] : [], rows_now: CFG.last_ok_at ? 3 : 0 };
  else if (b.action === "boWeeklyGet") d = { buyers: [{ code: "TBM", name: "Test Buyer" }] };
  else if (b.action === "boErpTest") d = { status: 200, ms: 140, rows_on_page: 3, rows_path: "data.orders", sample: [{ CustomerCode: "TBM", SalesOrderNo: "SO-1", BuyerPO: "PO9", LineNo: 1, Qty: 100, ShipDate: "2027-01-15" }, { CustomerCode: "TBM", SalesOrderNo: "SO-2", BuyerPO: "PO9", LineNo: 1, Qty: 50, ShipDate: "2027-02-01" }, { CustomerCode: "XYZ", SalesOrderNo: "SO-3", BuyerPO: "PO1", LineNo: 2, Qty: 10, ShipDate: "2027-03-01" }], fields: ["CustomerCode", "SalesOrderNo", "BuyerPO", "LineNo", "Qty", "ShipDate"], next_link: null };
  else if (b.action === "boErpSave") { if (b.secret && b.secret.key) SECRET = b.secret.key; Object.assign(CFG, b.config); CFG.secret_saved = { key: !!SECRET, token: false, pass: false }; if (typeof CFG.params === "string") CFG.params = CFG.params ? JSON.parse(CFG.params) : {}; d = { config: CFG }; }
  else if (b.action === "boErpSyncNow") { CFG.last_ok_at = new Date().toISOString(); d = { ok: true, pages: 2, fetched: 3, upserted: 3, removed: 0, skipped: 0 }; }
  else if (b.action === "boErpCompare") d = { buyer: "TBM", sheet: { lines: 2, qty: 150 }, erp: { lines: 2, qty: 150 }, rows: [{ po: "PO9", sheet: { lines: 2, qty: 150 }, erp: { lines: 2, qty: 150 }, same: true }], matching: 1 };
  return Promise.resolve({ status: 200, json: function () { return Promise.resolve({ ok: true, data: d }); } });
};
window.confirm = function () { return true; };
<\/script><script>${VIEW}<\/script><script>RCErp.mount(document.getElementById("p"), { requester_doc_id: "EMP1" });<\/script></body></html>`;

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.setContent(html);
const $ = (s) => page.locator(s);
await $("#eUrl").waitFor();
t(await $("text=Press Test connection first").count() === 1, "mapping waits for a test");
await $("#eUrl").fill("https://erp.example.com/api/orders");
await $("#eAuth").selectOption("header");
await $("#eHdr").fill("X-API-Key");
await $('[data-secret="key"]').fill("SECRET-KEY-123");
await $("#eTest").click();
await page.waitForSelector("text=Connected");
const out = await $("#eTestOut").innerText();
t(/HTTP 200/.test(out) && /3/.test(out) && out.includes("SalesOrderNo") && out.includes("SO-2"), "test shows status, rows, fields, sample");
const testCall = (await page.evaluate(() => window.CALLS)).find((c) => c.action === "boErpTest");
t(testCall && testCall.secret.key === "SECRET-KEY-123" && testCall.config.header_name === "X-API-Key", "test uses the typed key before saving");
await $("#eAuto").click();
t(await $("#eM_buyer_code").inputValue() === "CustomerCode" && await $("#eM_so_no").inputValue() === "SalesOrderNo" && await $("#eM_po_no").inputValue() === "BuyerPO" && await $("#eM_line_no").inputValue() === "LineNo" && await $("#eM_qty").inputValue() === "Qty" && await $("#eM_ship_date").inputValue() === "ShipDate", "auto-suggest by name");
await $("#eSaveMap").click();
await page.waitForSelector("text=Mapping saved");
t(await $("text=•••• saved").count() === 1 && await $('[data-replace="key"]').count() === 1, "key shows only as saved + Replace");
t(!(await page.content()).includes("SECRET-KEY-123"), "key is nowhere in the page after saving");
await $('[data-replace="key"]').click();
t(await $('[data-secret="key"]').inputValue() === "", "Replace opens an empty box");
t(await $('input[value="erp"]').isDisabled(), "ERP source locked before a good sync");
await $("#eSync").click();
await page.waitForSelector("text=Synced");
await page.waitForTimeout(1700);
t(!(await $('input[value="erp"]').isDisabled()), "ERP source allowed after a good sync");
await $("#eCmpB").selectOption("TBM");
await $("#eCmp").click();
await page.waitForSelector("text=POs matching");
t((await $("#eCmpOut").innerText()).includes("same"), "compare table");
await $('input[value="erp"]').check();
await $("#eSrcSave").click();
await page.waitForSelector("text=Now reading orders from the ERP");
t((await page.evaluate(() => window.CALLS)).some((c) => c.action === "boErpSave" && c.config.source === "erp"), "source switch saved");
t(await $("text=Order data source: ERP").count() === 1, "status says ERP");
await page.setViewportSize({ width: 390, height: 800 });
t(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "no sideways scroll on a phone");
t(errors.length === 0, "no page errors: " + errors.join(" | "));
await browser.close();
console.log(ok + " passed, " + bad + " failed");
process.exit(bad ? 1 : 0);
