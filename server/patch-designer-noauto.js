// patch-designer-noauto.js - 15 Dec 2026 (Priyanshu): Team Designing - no automatic assigning; the manager hands mail out.
// Uses the existing manager-first list (rm_settings.mgr_first_boxes, Admin -> Mail rules): the alias / domain / name / trail /
// buddy rules already skip a mailbox on it. The usual-handler rule (7 Dec) did not look at the list - now it does.
// One-time job adds designer@rugscreation.com to the list (other entries kept; undo key saved). Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "local-server", "server.mjs");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__designernoauto")) { console.log("already patched"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("anchor not found once: " + a.slice(0, 70)); s = s.replace(a, b); };
rep("        and h.tot >= 3 and h.n::numeric / h.tot >= 0.95\n",
    "        and h.tot >= 3 and h.n::numeric / h.tot >= 0.95\n        and not exists (select 1 from public.rm_settings mf where mf.key = 'mgr_first_boxes' and jsonb_typeof(mf.value) = 'array' and mf.value ? lower(th.mailbox))   /* __designernoauto: manager-first team = no usual-handler either */\n");
const A = 'if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpTraceJob(TPTRACE).catch((e) => log("one-time job", TPTRACE.id, "error:", e.message)), 3 * 60000);\n';
rep(A, A + `/* __designernoauto 15 Dec 2026: Team Designing is manager-first again - no automatic assigning, Jai Mala hands mail out. */
const DESNOAUTO = { id: "designer-noauto-2026-12-15", box: "designer@rugscreation.com" };
async function desNoAutoJob(j) {
  const mark = "job_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  try {
    const cur = (await pool.query("select value from public.rm_settings where key = 'mgr_first_boxes'")).rows[0];
    const was = cur && Array.isArray(cur.value) ? cur.value : [];
    await put(pool, undo, { at: new Date().toISOString(), was, note: "to put it back: update rm_settings set value = <was> where key = 'mgr_first_boxes'" });
    const now = was.map((x) => String(x).toLowerCase()).includes(j.box) ? was : [...was, j.box];
    await put(pool, "mgr_first_boxes", now);
    const summary = "Team Designing (" + j.box + ") is manager-first: automatic assigning is off for it, the manager hands mail out. List now " + JSON.stringify(now);
    await put(pool, mark, { at: new Date().toISOString(), summary, undo_key: undo });
    log("one-time job", j.id, "-", summary);
  } catch (e) { log("one-time job", j.id, "FAILED, nothing was changed:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => desNoAutoJob(DESNOAUTO).catch((e) => log("one-time job", DESNOAUTO.id, "error:", e.message)), 60000);
`);
fs.writeFileSync(f, s); console.log("patched");
