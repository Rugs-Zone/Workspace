/* Bug #9 test: the server must not call a rollback done while a file is not really back.
   Runs the real update safety net from server.mjs (or SERVER_FILE=...) in throwaway folders. Nothing real is touched. */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";
const here0 = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(process.env.SERVER_FILE || path.join(here0, "local-server/server.mjs"), "utf8");
const block = src.slice(src.indexOf("const STATE_FILE"), src.indexOf("the server remembers its own last log lines")).replace(/\/\* ---- 25 Nov[\s\S]*$/, "");
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
/* failures = how many copies of b.mjs go wrong; "throw" = locked file, "half" = copy says fine but is cut short */
function boot(failures, how = "throw", state) {
  const here = fs.mkdtempSync(path.join(os.tmpdir(), "rbtest-"));
  for (const f of ["a.mjs", "b.mjs"]) { fs.writeFileSync(path.join(here, f), "new " + f); fs.writeFileSync(path.join(here, f + ".bak"), "old " + f); }
  fs.writeFileSync(path.join(here, "version.txt"), "B");
  fs.writeFileSync(path.join(here, "update-state.json"), JSON.stringify(state || { phase: "swapping", from: "A", to: "B", files: ["a.mjs", "b.mjs"], had: ["a.mjs", "b.mjs"] }));
  let tries = 0, exits = 0; const logs = [];
  const myFs = { ...fs, copyFileSync: (s, d) => { if (d.endsWith("b.mjs") && tries++ < failures) { if (how === "half") return fs.writeFileSync(d, "ol"); throw new Error("file is locked"); } return fs.copyFileSync(s, d); } };
  const proc = { env: { ROLLBACK_WAIT_MS: "1" }, exit: () => { exits++; throw new Error("__exit"); } };
  const say = { log: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) };
  try { new Function("fs", "path", "here", "process", "console", "setTimeout", block)(myFs, path, here, proc, say, () => {}); } catch (e) { if (e.message !== "__exit") logs.push("CRASH " + e.message); }
  const read = f => { try { return fs.readFileSync(path.join(here, f), "utf8"); } catch { return ""; } };
  const out = { tries, exits, logs: logs.join(" | "), b: read("b.mjs"), ver: read("version.txt"), st: JSON.parse(read("update-state.json") || "{}") };
  fs.rmSync(here, { recursive: true, force: true }); return out;
}
let r = boot(0);
ok("all files copy: rolled back", r.st.phase === "rolledback" && r.b === "old b.mjs" && r.ver === "A" && r.st.bad === "B", JSON.stringify(r));
r = boot(2);
ok("locked twice: tried again until it is back", r.st.phase === "rolledback" && r.b === "old b.mjs" && r.tries === 3, JSON.stringify(r));
r = boot(1, "half");
ok("a half copy is noticed and copied again", r.st.phase === "rolledback" && r.b === "old b.mjs", JSON.stringify(r));
r = boot(99);
ok("never copies: 5 tries, then stops trying", r.tries === 5 && r.exits === 1, "tries " + r.tries);
ok("never copies: not called a success, loud warning, file named", r.st.phase === "rollback-failed" && r.st.bad === "B" && /WARNING/.test(r.logs) && /b\.mjs/.test(r.logs), r.st.phase + " / " + r.logs);
r = boot(0, "throw", { phase: "rollback-failed", bad: "B", failed: ["b.mjs"] });
ok("next start: server runs, no retry loop", r.exits === 0 && r.tries === 0 && r.st.phase === "rollback-failed", JSON.stringify(r));
ok("a rollback-failed state is shown in the server's own log page", /readState\(\)[\s\S]{0,200}rollback-failed/.test(src.slice(src.indexOf("__srvlog:end"))), "no warning after the log is set up");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
