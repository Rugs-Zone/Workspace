/* Bug #10: the server restarted (watchdog, update, Admin button) in the middle of work and kept no reason.
   Runs the real restart code from server.mjs and checks every planned restart goes through it. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "local-server");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
const src = fs.readFileSync(path.join(dir, "server.mjs"), "utf8").replace(/\r\n/g, "\n"), watch = fs.readFileSync(path.join(dir, "mail-watch.mjs"), "utf8");
const i = src.indexOf("/* __drain10:start"), j = src.indexOf("/* __drain10:end */");
ok("there is one restart that waits for work", i > 0 && j > i, "not found");
if (i > 0 && j > i) {
  const saved = [], lines = [];
  const make = () => new Function("log", "fs", "path", "here", src.slice(i, j) + "return { working, restartWhenIdle, stopping: () => STOPPING };")((...a) => lines.push(a.join(" ")), { writeFileSync: (p, t) => saved.push(t), readFileSync: () => { throw 0; } }, path, "x");
  let s = make(), done = false, left = null;
  s.working(() => new Promise(z => setTimeout(z, 150))).then(() => done = true);
  await s.restartWhenIdle("test reason", 5000, () => { left = done; }, 10);
  ok("a send that is running finishes before the restart", left === true, left);
  ok("the reason is kept in a file", /test reason/.test(saved[0] || ""), saved);
  ok("new work is turned away once a restart is waiting", s.stopping() === true, s.stopping());
  s = make(); s.working(() => new Promise(() => {})); let out = false;
  await s.restartWhenIdle("stuck", 100, () => { out = true; }, 10);
  ok("a stuck job does not block the restart for ever", out && /gave up waiting/.test(saved.at(-1)), saved.at(-1));
}
ok("the update restarts that way", /return restartWhenIdle\("update to "/.test(src), "exits at once");
ok("the Admin restart button does too", /setTimeout\(\(\) => restartWhenIdle\(/.test(src), "exits at once");
ok("the watchdog is given it", /w\.start\(\{[^}]*restart: restartWhenIdle/.test(src) && /restart\(`watchdog/.test(watch), "exits at once");
ok("requests are refused while restarting", /if \(STOPPING && !rq\.url\.startsWith\("\/health"\)\)/.test(src), "still accepted");
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
