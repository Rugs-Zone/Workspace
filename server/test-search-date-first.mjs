/* test-search-date-first.mjs - 30 Nov 2026
 *
 * The bug, in Viney Beniwal's own words: he searched a mail from Mudita, and the mail he
 * wanted came out LAST - an October 2025 one sat above today's.
 *
 * Runs against the BUILT app (mail-app.html) in real headless Edge, so the whole shipped
 * chain is in play, ownership rules included.
 *
 * Run:  node server/test-search-date-first.mjs
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(__dirname, "..", ".tmp", "node_modules", "playwright-core"));
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PAGE = "file:///" + path.join(__dirname, "..", "mail-app.html").replace(/\\/g, "/");

let pass = 0, fail = 0;
const ck = (n, g, w) => { const ok = JSON.stringify(g) === JSON.stringify(w); console.log((ok ? "  PASS  " : "  FAIL  ") + n + (ok ? "" : "   (got " + JSON.stringify(g) + ", wanted " + JSON.stringify(w) + ")")); ok ? pass++ : fail++; };

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs = [];
page.on("pageerror", e => errs.push(String(e.message || e)));
await page.addInitScript(() => { try { localStorage.setItem("rugs-maint-ok", "1"); } catch (e) { } });
await page.goto(PAGE, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(900);

const setup = await page.evaluate(() => {
  if (typeof srchRank !== "function") return "the search block is not in the app";
  PEOPLE.length = 0;
  PEOPLE.push(
    { id: "viney", name: "Viney Beniwal", login: "merchandiser4@rugscreation.com", dept: "ta", role: "Executive", active: true, perm: {} },
    { id: "jagjit", name: "Jagjit Singh", login: "merchandiser2@rugscreation.com", dept: "ta", role: "Manager", active: true, perm: {} },
    { id: "adm", name: "Priyanshu Tomar", login: "marketing@rugscreation.com", dept: "ta", role: "Admin", active: true, perm: {} });
  DEPTS.length = 0;
  DEPTS.push({ id: "ta", name: "Team Alpha", box: "teamalpha@", color: "#ff5001" });

  const NOW = Date.now(), H = 36e5;
  const OCT25 = Date.parse("2025-10-14T09:00:00+05:30");
  const inc = (at, body, from, email, atts) => ({ at, from: from || "Hershika", email: email || "h@linear.com", body: body || "", to: "teamalpha@rugscreation.com", cc: "", atts: atts || [], files: [] });
  const T = (id, sub, msgs, extra) => Object.assign({
    id: "ta:" + id, box: "teamalpha@rugscreation.com", dept: "ta", from: msgs[0].from, email: msgs[0].email,
    sub, pre: String(msgs[0].body || "").slice(0, 120), last: msgs[msgs.length - 1].at,
    owner: null, status: "open", folder: "inbox", unread: false, hist: [], cats: [], msgs, flag: 0, pinned: 0
  }, extra || {});

  S.threads = [
    /* TODAY, and really FROM Mudita - this is the one Viney wanted */
    T(1, "SS27 carpet sampling", [inc(NOW - 2 * H, "Please check the sample.", "Mudita Sharma", "mudita@buyerhouse.com")]),
    /* October 2025, and the name is in the SUBJECT - the old order put this one on top */
    T(2, "Mudita handover notes", [inc(OCT25, "Handover of the old season.", "Rakesh", "rakesh@buyerhouse.com")]),
    /* yesterday, the name only inside the mail text */
    T(3, "Weekly update", [inc(NOW - 26 * H, "Mudita will confirm the counts tomorrow.")]),
    /* last week, the name only on an attachment */
    T(4, "Documents", [inc(NOW - 7 * 24 * H, "Files attached.", "Hershika", "h@linear.com", [{ name: "mudita-packing.pdf", mime: "application/pdf", size: 1000 }])])
  ];
  S.settings = {}; S.prefs = S.prefs || {};
  ME = "adm";
  app = "mail";
  view = { type: "box", dept: "ta", folder: "inbox" };
  if (typeof filt !== "undefined") filt = "all";
  if (typeof tab !== "undefined") tab = "focused";
  const lg = document.getElementById("login"); if (lg) lg.hidden = true;
  document.body.classList.remove("signedout");
  if (!document.getElementById("q")) return "no search box";
  window.__sort = (v) => { S.prefs = Object.assign({}, S.prefs, { lv: Object.assign({}, (S.prefs || {}).lv || {}, v) }); };
  window.__rows = (q) => { document.getElementById("q").value = q; return listRows().map(t => ({ sub: t.sub, at: rowWhen(t) })); };
  window.__as = (id) => { ME = id; };
  return "ok";
});
ck("the search block is in the built app", setup, "ok");

/* ------------------------------------------------- the bug, as reported --- */
console.log("\n=== searching mudita, the way it ships (Sort: Date) ===");
for (const [id, label] of [["viney", "Viney (member)"], ["jagjit", "manager"], ["adm", "admin"]]) {
  const r = await page.evaluate((who) => { window.__as(who); window.__sort({ sort: "date", dir: "desc" }); return window.__rows("mudita"); }, id);
  ck("as " + label + ": today's mail FROM Mudita is row 1", /SS27 carpet sampling/.test(r[0] ? r[0].sub : ""), true);
  ck("as " + label + ": the October 2025 mail is NOT above it", r.findIndex(x => /handover/i.test(x.sub)) > 0, true);
  ck("as " + label + ": the October 2025 mail is last (it is the oldest)", /handover/i.test(r[r.length - 1].sub), true);
  ck("as " + label + ": every row is newest first", r.every((x, i) => i === 0 || r[i - 1].at >= x.at), true);
  ck("as " + label + ": all four mails are still found", r.length, 4);
}

console.log("\n=== Oldest first still means oldest first ===");
const asc = await page.evaluate(() => { window.__as("adm"); window.__sort({ sort: "date", dir: "asc" }); return window.__rows("mudita"); });
ck("the October 2025 mail is row 1", /handover/i.test(asc[0].sub), true);
ck("and the rows run oldest to newest", asc.every((x, i) => i === 0 || asc[i - 1].at <= x.at), true);

console.log("\n=== Best match is still there, for anybody who wants it ===");
const bm = await page.evaluate(() => { window.__as("adm"); window.__sort({ sort: "match", dir: "desc" }); return window.__rows("mudita"); });
ck("the subject hit comes first again", /handover/i.test(bm[0].sub), true);
ck("the sender hit comes next", /SS27 carpet sampling/.test(bm[1].sub), true);
ck("then the mail text", /Weekly update/.test(bm[2].sub), true);
ck("then the attachment name", /Documents/.test(bm[3].sub), true);
const bmAsc = await page.evaluate(() => { window.__as("adm"); window.__sort({ sort: "match", dir: "asc" }); return window.__rows("mudita"); });
ck("Best match + Oldest first still ranks first", /handover/i.test(bmAsc[0].sub), true);

console.log("\n=== the View menu says so ===");
const menu = await page.evaluate(() => {
  window.__sort({ sort: "match", dir: "desc" });
  const h = vmHTML(), lab = vmLabel();
  window.__sort({ sort: "date", dir: "desc" });
  return { h: h, lab: lab, dflt: vmLabel(), def: LV_DEF.sort };
});
ck("Sort by offers Best match", menu.h.includes("Best match"), true);
ck("picking it says Best match, not undefined", menu.lab, "View: Best match");
ck("the shipped default is still Date", menu.def, "date");
ck("and Date says plain View", menu.dflt, "View");
ck("Order reads Newest first for Best match", /Newest first/.test(menu.h), true);

/* --------------------------------------------- nothing else moved ---------- */
console.log("\n=== the Inbox itself is untouched ===");
const box = await page.evaluate(() => { window.__as("viney"); window.__sort({ sort: "date", dir: "desc" }); return window.__rows("").map(x => x.sub); });
ck("with no words typed the Inbox is newest first", box[0], "SS27 carpet sampling");
ck("and it holds every mail", box.length, 4);

ck("no page errors", errs.join(" | "), "");
await browser.close();
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
