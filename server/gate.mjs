#!/usr/bin/env node
/* THE GATE - every change to Rugs Email passes these barriers before it is pushed / published.
   Fixed rule of this project (9 Dec 2026, Priyanshu). Fast on purpose: about 2-3 minutes.
   Run:  node server/gate.mjs          -> prints a grade card, exit 0 only when every barrier passes
   A barrier that cannot run here (no browser) is FAILED, never skipped silently.

   B1 BUILD     the code parses, the app file decodes, build numbers agree
   B2 SMOKE     the app starts headless, no script errors, login drawn (server/test-mail-smoke.mjs)
   B3 REAL USER the Windows-app look (1.8.4): row click opens a mail, compose opens,
                Send = ONE click with no question, no page errors (server/gate/real-user.mjs)
   B4 WEIGHT    the app does not quietly get heavier: file size, timers, core-function wrappers
   B5 RECORD    PROGRESS.md has a line for this build */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..");
const card = []; const t0 = Date.now();
const run = (cmd, args, opt = {}) => spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", timeout: opt.timeout || 240000, maxBuffer: 64 << 20 });
const add = (b, name, ok, why) => card.push({ b, name, ok: !!ok, why: ok ? "" : (why || "") });

/* limits: raise only on purpose, in the same commit, with a reason in PROGRESS.md */
const LIMIT = { appMB: 1.25, timers: 45, renderWraps: 55, composeWraps: 32, rowHTMLWraps: 30, listRowsWraps: 24 };

// ---------- B1 BUILD
{ const r = run("node", ["server/check-scripts.js"]); add("B1", "all scripts parse", r.status === 0 && /parse/.test(r.stdout), (r.stdout + r.stderr).trim().split("\n").slice(-2).join(" "));
  const d = run("node", ["server/mailapp-b64.js", "decode"]); add("B1", "mail-app.html decodes", d.status === 0, d.stderr.slice(0, 200));
  let html = ""; try { html = fs.readFileSync(path.join(ROOT, ".tmp/email.html"), "utf8"); } catch {}
  const b = (html.match(/const APP_BUILD='([^']+)'/) || [])[1] || "";
  const v = (fs.readFileSync(path.join(ROOT, "mail-version.txt"), "utf8") || "").trim();
  add("B1", "APP_BUILD = mail-version.txt", b && b === v, `APP_BUILD ${b} vs mail-version.txt ${v}`);
  for (const f of fs.readdirSync(path.join(ROOT, "server/local-server")).filter(f => /\.(mjs|js)$/.test(f))) {
    const c = run("node", ["--check", path.join("server/local-server", f)]); if (c.status !== 0) add("B1", "server file " + f, false, c.stderr.split("\n")[0]); }
  add("B1", "server files pass node --check", !card.some(x => x.b === "B1" && x.name.startsWith("server file ")), "see above");
  globalThis.__html = html; globalThis.__build = b; }

// ---------- B2 SMOKE
{ const r = run("node", ["server/test-mail-smoke.mjs"], { timeout: 240000 }); const last = (r.stdout || "").trim().split("\n").pop() || "";
  const m = last.match(/(\d+) PASS, (\d+) FAIL/); add("B2", "smoke test", m && m[2] === "0", last || r.stderr.slice(0, 200)); }

// ---------- B3 REAL USER
{ const r = run("node", ["server/gate/real-user.mjs"], { timeout: 180000 }); let j = null;
  try { j = JSON.parse((r.stdout || "").trim().split("\n").pop()); } catch {}
  if (!j) add("B3", "real-user test ran", false, (r.stderr || r.stdout || "no output").trim().split("\n").slice(-2).join(" ").slice(0, 240));
  else for (const c of j.checks) add("B3", c.n, c.ok, c.why); }

// ---------- B4 WEIGHT
{ const html = globalThis.__html || ""; const mb = fs.statSync(path.join(ROOT, "mail-app.html")).size / 1048576;
  const cnt = re => (html.match(re) || []).length;
  const w = f => cnt(new RegExp("\\b" + f + "=function|(var|const|let) _[A-Za-z0-9]*=" + f + ";|" + f + " = function", "g"));
  add("B4", `app file ${mb.toFixed(2)} MB (max ${LIMIT.appMB})`, mb <= LIMIT.appMB, "the app grew past the limit");
  const tm = cnt(/setInterval\(/g); add("B4", `repeating timers ${tm} (max ${LIMIT.timers})`, tm <= LIMIT.timers, "too many timers slow old PCs - join them");
  for (const [f, k] of [["render", "renderWraps"], ["compose", "composeWraps"], ["rowHTML", "rowHTMLWraps"], ["listRows", "listRowsWraps"]]) {
    const n = w(f); add("B4", `${f} wrapped ${n}x (max ${LIMIT[k]})`, n <= LIMIT[k], "replace an old layer instead of adding one more"); }
  add("B4", "memory rule M1 still 250 MB", /MEM_CAP_MB\s*=\s*250\b/.test(html), "MEM_CAP_MB = 250 missing"); }

// ---------- B5 RECORD
{ const p = fs.readFileSync(path.join(ROOT, "PROGRESS.md"), "utf8"); const b = globalThis.__build || "";
  add("B5", "PROGRESS.md mentions build " + b, b && p.includes(b), "add one line to PROGRESS.md for this build"); }

// ---------- grade card
const by = {}; for (const c of card) (by[c.b] = by[c.b] || []).push(c);
const NAMES = { B1: "BUILD", B2: "SMOKE", B3: "REAL USER", B4: "WEIGHT", B5: "RECORD" };
let allOk = true; console.log("\nRUGS EMAIL GATE - build " + (globalThis.__build || "?"));
for (const b of ["B1", "B2", "B3", "B4", "B5"]) { const xs = by[b] || [{ name: "did not run", ok: false, why: "" }]; const ok = xs.every(x => x.ok); allOk = allOk && ok;
  console.log(`${ok ? "PASS" : "FAIL"}  ${b} ${NAMES[b]}`); for (const x of xs) if (!x.ok) console.log(`        x ${x.name}${x.why ? " - " + x.why : ""}`); }
console.log(allOk ? `\nALL BARRIERS PASSED (${Math.round((Date.now() - t0) / 1000)} s) - OK TO PUSH` : "\nBLOCKED - fix the FAIL lines, then run the gate again. Do not push.");
process.exit(allOk ? 0 : 1);
