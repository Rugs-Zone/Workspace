// Runs the real selfUpdate() from server.mjs in throwaway folders; GitHub is replaced by local files. Nothing real is touched.
// node server/test-self-update.mjs [folder with another server.mjs to test instead]
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "local-server");
const src = fs.readFileSync(path.join(process.argv[2] || REPO, "server.mjs"), "utf8");
const a = src.indexOf("const UPD_FILES"), b = src.indexOf('if (process.env.UPDATE_OFF === "1")', a);
const FILES = [...src.slice(a, src.indexOf("]", a)).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
let pass = 0, fail = 0; const ok = (n, c, why = "") => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  " + why)); };
async function run({ mine, want, drop = [], breakFile }) {
  const here = fs.mkdtempSync(path.join(os.tmpdir(), "updtest-"));
  for (const f of FILES) if (!drop.includes(f)) fs.writeFileSync(path.join(here, f), "// old " + f);
  fs.writeFileSync(path.join(here, "version.txt"), mine);
  const logs = []; let st = {}, restarted = false, err = "";
  const fetch = async (u) => { const f = u.split("/").pop(); const t = f === "version.txt" ? want : f === breakFile ? "const x = ;".padEnd(3000) : fs.readFileSync(path.join(REPO, f), "utf8"); return { ok: true, status: 200, text: async () => t }; };
  const proc = { env: {}, pid: process.pid + "-" + path.basename(here), execPath: process.execPath, exit: () => { restarted = true; throw new Error("__exit"); } };
  const fn = new Function("fs", "path", "os", "crypto", "here", "log", "fetch", "process", "UPD_BASE", "readState", "writeState", "imp", "const restartWhenIdle = () => process.exit(0);\n" + src.slice(a, b).replace(/import\(/g, "imp(") + "\nreturn selfUpdate;")(
    fs, path, os, crypto, here, (...x) => logs.push(x.join(" ")), fetch, proc, "http://x/", () => st, (s) => { st = s; }, (m) => import(m));
  try { await fn(); } catch (e) { if (e.message !== "__exit") err = e.message; }
  const out = { restarted, err, logs: logs.join(" | "), ver: fs.readFileSync(path.join(here, "version.txt"), "utf8"), same: FILES.every((f) => { try { return fs.readFileSync(path.join(here, f), "utf8") === fs.readFileSync(path.join(REPO, f), "utf8"); } catch { return false; } }), old: FILES.filter((f) => !drop.includes(f)).every((f) => fs.readFileSync(path.join(here, f), "utf8") === "// old " + f) };
  fs.rmSync(here, { recursive: true, force: true }); return out;
}
const [n, m, h, z, c] = await Promise.all([
  run({ mine: "A", want: "B" }), run({ mine: "A", want: "B", drop: ["mail-watch.mjs"] }), run({ mine: "B", want: "B", drop: ["mail-watch.mjs"] }),
  run({ mine: "B", want: "B" }), run({ mine: "A", want: "B", drop: ["mail-watch.mjs"], breakFile: "server.mjs" })]);
ok("normal update installs every file", n.restarted && n.ver === "B" && n.same, n.err || n.logs);
ok("update works when a file is new on this PC", m.restarted && m.ver === "B" && m.same, m.err || m.logs);
ok("same version but a file is missing: it is fetched", h.restarted && h.same, h.err || "nothing happened");
ok("same version and complete: nothing happens", !z.restarted && z.old && !z.err, z.err || z.logs);
ok("a release with a code error still changes nothing", !c.restarted && c.ver === "A" && c.old, c.err || c.logs);
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
