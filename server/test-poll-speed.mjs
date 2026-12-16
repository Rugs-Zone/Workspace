/* test-poll-speed.mjs - 16 Dec 2026 (__pollspeed). Runs server/perf-poll.mjs three ways and checks:
   a change I can see is drawn (not skipped), a colleague's private change is skipped, and a skipped-type change
   in the conversation open on my screen is still drawn. Run: node server/test-poll-speed.mjs */
import { execFileSync } from "node:child_process";
import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const run = env => { const o = execFileSync("node", [path.join(here, "perf-poll.mjs"), "3"], { env: { ...process.env, ...env }, encoding: "utf8", timeout: 110000 }); return JSON.parse(o.slice(o.indexOf("{"), o.lastIndexOf("}") + 1)); };
let pass = 0, fail = 0; const ck = (n, c, w) => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " - " + w)); c ? pass++ : fail++; };
const vis = run({ OTHER: "" }); ck("a change in my own mail is drawn", vis.skipped === 0 && !vis.errors.length, JSON.stringify(vis.skipped));
const oth = run({ OTHER: "1" }); ck("a colleague's private change is not drawn (no freeze)", oth.skipped === 3 && !oth.errors.length, JSON.stringify(oth.skipped));
const op = run({ OTHER: "1", OPEN: "1" }); ck("the conversation open on my screen is always drawn", op.skipped < 3 && !op.errors.length, JSON.stringify(op.skipped));
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
