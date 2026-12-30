/* measure-desktop.mjs - 30 Dec 2026. Starts the Windows app's code (Electron, from source, NOT the installed app) on this PC with a made-up
   mailbox served from this PC, and measures: time until the inbox is drawn, and the memory of ALL its processes after the page has been idle.
   Nothing leaves the PC: a tiny local web server answers, the real mail server is never called. A temporary user-data folder is used,
   so the installed Rugs Email and its saved mail are not touched.
   Run: node server/measure-desktop.mjs <app-dir> <out.json> [low-power-mode: on|off|auto]
   <app-dir> holds main.js; Electron itself is taken from RUGS_ELECTRON (default: .tmp/electron45, unzipped from the electron cache of the 1.8.9 build). */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawn, execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.resolve(process.argv[2]), OUT = process.argv[3] || path.join(ROOT, ".tmp/desktop.json"), MODE = process.argv[4] || "auto";
const EXE = process.env.RUGS_ELECTRON || path.join(ROOT, ".tmp", "electron45", "electron.exe");
const IDLE = +(process.env.IDLE_SEC || 25);
const src = fs.readFileSync(path.join(ROOT, "server", "measure-lowpc.mjs"), "utf8");
const SETUPSRC = src.slice(src.indexOf("const SETUP = "), src.indexOf("/* ---------- measure-lowpc"));
let page = fs.readFileSync(path.join(ROOT, "mail-app.html"), "utf8");
const inject = "<script>try{localStorage.setItem('rugs-maint-ok','1')}catch(e){}(function(){" + SETUPSRC.replace("const SETUP = ", "var SETUP = ") +
  "var t0=Date.now();window.onerror=function(m){try{fetch('/beacon?jserr='+encodeURIComponent(String(m).slice(0,120)))}catch(e){}};document.addEventListener('DOMContentLoaded',function(){fetch('/beacon?dcl='+Date.now())});window.addEventListener('load',function(){fetch('/beacon?load='+Date.now());setTimeout(async function(){try{SETUP();S.threads=window.__th;view={type:'box',dept:'tp',folder:'inbox'};app='mail';render();" +
  "for(var i=0;i<600;i++){if(document.querySelectorAll('.list .m[data-open]').length>=10)break;await new Promise(function(r){requestAnimationFrame(r)})}" +
  "fetch('/beacon?inbox='+Date.now()+'&lite='+(window.LITE?1:0)+'&desk='+JSON.stringify(window.rzDesktop&&window.rzDesktop.lowPower||null))}catch(e){fetch('/beacon?err='+encodeURIComponent(String(e)))}},1200)})})()</script>";
page = page + inject;   /* the page has no real closing body tag (the only one is inside a script string), so the extra script goes at the very end */
const got = {}; const srv = http.createServer((q, r) => { const u = new URL(q.url, "http://x"); if (process.env.DEBUG_MEASURE) console.error("REQ", q.method, q.url.slice(0, 80));
  if (u.pathname === "/beacon") { for (const [k, v] of u.searchParams) got[k] = v; got.at = Date.now(); r.end("ok"); return; }
  if (u.pathname === "/mail.html") { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(page); return; }
  r.statusCode = 404; r.end(""); });
await new Promise(ok => srv.listen(0, "127.0.0.1", ok)); const PORT = srv.address().port;
const UD = fs.mkdtempSync(path.join(os.tmpdir(), "rzmeasure-")); if (MODE !== "auto") { fs.mkdirSync(UD, { recursive: true }); fs.writeFileSync(path.join(UD, "low-power.json"), JSON.stringify({ mode: MODE })); }
const ps = c => execFileSync("powershell", ["-NoProfile", "-Command", c], { encoding: "utf8" });
const t0 = Date.now();
const child = spawn(EXE, [APP, "--user-data-dir=" + UD], { env: { ...process.env, RUGS_URL: "http://127.0.0.1:" + PORT + "/mail.html", RUGS_API_HOST: "127.0.0.1:" + PORT }, stdio: "ignore" });
for (let i = 0; i < 240 && !got.inbox && !got.err; i++) await new Promise(r => setTimeout(r, 250));
const R = { app: APP, mode: MODE, ramGB: +(os.totalmem() / 1073741824).toFixed(1), cores: os.cpus().length, startToInboxMs: got.inbox ? +got.inbox - t0 : null, pageLite: got.lite, desktopSays: got.desk, pageError: got.err || got.jserr || null, dcl: got.dcl, load: got.load, at: new Date().toISOString() };
const mem = () => { const j = ps("$u='" + UD + "'; Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Where-Object { $_.CommandLine -like ('*' + $u + '*') -or $_.ParentProcessId -eq " + child.pid + " -or $_.ProcessId -eq " + child.pid + " } | Select-Object ProcessId,WorkingSetSize,PrivatePageCount,CommandLine | ConvertTo-Json -Compress");
  let a = []; try { a = JSON.parse(j); if (!Array.isArray(a)) a = [a]; } catch (e) {} return { processes: a.length, workingSetMB: Math.round(a.reduce((s, x) => s + x.WorkingSetSize, 0) / 1048576), privateMB: Math.round(a.reduce((s, x) => s + x.PrivatePageCount, 0) / 1048576),
    kinds: a.map(x => (/--type=(\w[\w-]*)/.exec(x.CommandLine || "") || [0, "main"])[1]).join(",") }; };
await new Promise(r => setTimeout(r, 3000)); R.memoryAfter3s = mem();
await new Promise(r => setTimeout(r, IDLE * 1000)); R.memoryAfterIdle = mem(); R.idleSeconds = IDLE;
try { execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" }); } catch (e) {} srv.close();
try { fs.rmSync(UD, { recursive: true, force: true }); } catch (e) {}
R.notes = ["Electron is started from the source folder (not the installed app); a temporary user-data folder is used. A made-up mailbox of 800 conversations is injected into the page; the real server is not called.", "This PC has " + R.ramGB + " GB RAM and " + R.cores + " cores, so low-power only starts when MODE is on; 'auto' shows what the app decides here."];
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(R, null, 1)); console.log(JSON.stringify(R, null, 1));
