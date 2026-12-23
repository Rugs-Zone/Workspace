// 23 Dec 2026, bug 10: planned restarts (watchdog, update, Admin button) now wait for running work, at most 90 s,
// turn new requests away meanwhile, and keep the reason in restart-reason.txt and the log.
// node server/patch-restart-drain-10.js
const fs = require("fs"), D = "server/local-server/";
const edit = (file, fn) => { let s = fs.readFileSync(D + file, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(file + ": not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
  fn(rep); fs.writeFileSync(D + file, crlf ? s.replace(/\n/g, "\r\n") : s); };
if (fs.readFileSync(D + "server.mjs", "utf8").includes("__drain10")) { console.log("already done"); process.exit(0); }
edit("server.mjs", rep => {
  rep("http.createServer(async (rq, rs) => {\n", `/* __drain10:start - 23 Dec 2026, bug 10: a planned restart lets running work finish first */
let WORKING = 0, STOPPING = false;
async function working(fn) { WORKING++; try { return await fn(); } finally { WORKING--; } }
async function restartWhenIdle(why, maxMs = 90000, exit = (c) => process.exit(c), step = 500) {
  if (STOPPING) return;
  STOPPING = true;
  log("restart asked:", why, "- jobs still running:", WORKING);
  const end = Date.now() + maxMs;
  while (WORKING > 0 && Date.now() < end) await new Promise((r) => setTimeout(r, step));
  const note = new Date().toISOString() + " " + why + (WORKING > 0 ? " (gave up waiting for " + WORKING + " job(s))" : "");
  try { fs.writeFileSync(path.join(here, "restart-reason.txt"), note); } catch {}
  log("restarting:", note);
  exit(0);
}
try { console.log("last planned restart:", fs.readFileSync(path.join(here, "restart-reason.txt"), "utf8")); } catch {}
/* __drain10:end */
const onRequest = async (rq, rs) => {
`);
  rep("}).listen(PORT, process.env.LISTEN_HOST", `};
http.createServer((rq, rs) => {
  if (STOPPING && !rq.url.startsWith("/health")) {
    guardCors(rq, rs);
    rs.writeHead(503, { ...SRV_CORS, "content-type": "application/json" });
    return rs.end(JSON.stringify({ error: "The mail server is restarting - try again in a minute" }));
  }
  return working(() => onRequest(rq, rs));
}).listen(PORT, process.env.LISTEN_HOST`);
  rep("async function cronCall(action) {\n  const k =", "async function cronCall(action) {\n  if (STOPPING) return;\n  return working(() => cronRun1(action));\n}\nasync function cronRun1(action) {\n  const k =");
  rep("w.start({ pool, log, cronCall, handler });", "w.start({ pool, log, cronCall, handler, restart: restartWhenIdle });");
  rep("setTimeout(() => process.exit(0), 1500);", 'setTimeout(() => restartWhenIdle("restart button (Admin)"), 1500);');
  rep('log("updated to", want, "- restarting now");\n  process.exit(0);', 'log("updated to", want, "- restarting when the running work is done");\n  return restartWhenIdle("update to " + want);');
});
edit("mail-watch.mjs", rep => {
  rep('L("mail-watch: restarting the server to clear the stalled sync"); setTimeout(() => process.exit(0), 500); return;',
      'L("mail-watch: restarting the server to clear the stalled sync"); restart(`watchdog: no mailbox synced for ${age.toFixed(0)} min`); return;');
  rep("export function start(o) {\n  setup(o);\n", "export function start(o) {\n  setup(o);\n  if (o.restart) restart = o.restart;\n");
  rep('const flag = path.join(here, ".watch-restart");\n', 'const flag = path.join(here, ".watch-restart");\nlet restart = () => setTimeout(() => process.exit(0), 500);   /* server.mjs hands in one that waits for running work */\n');
});
fs.writeFileSync(D + "version.txt", "2026-12-23-c");
console.log("patched server 2026-12-23-c");
