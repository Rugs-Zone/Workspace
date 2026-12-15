// patch-designer-resync.js - 15 Dec 2026 (Priyanshu for Jai Mala): re-read designer@ from Gmail since 14 Dec 00:00 IST.
// Re-uses the Team Pulse re-sync job (tpResyncJob): lists Gmail, counts what is not stored, winds the sync cursor back
// if anything is missing (nothing is duplicated), checks again for 20 min, report in Admin -> Server -> jobs. Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "local-server", "server.mjs");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__designerresync")) { console.log("already patched"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("anchor not found once: " + a.slice(0, 70)); s = s.replace(a, b); };
rep('out.summary = "Team Pulse since 1 PM IST: Gmail "', 'out.summary = (j.label || "Team Pulse since 1 PM IST") + ": Gmail "');
rep('[j.box, String(to), "re-reading from 12:50 IST 12 Dec to pick up "', '[j.box, String(to), (j.note || "re-reading from 12:50 IST 12 Dec") + " to pick up "');
const A = 'if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpResyncJob(TPRESYNC).catch((e) => log("one-time job", TPRESYNC.id, "error:", e.message)), 45000);\n';
rep(A, A + `/* __designerresync 15 Dec 2026: Jai Mala - re-read designer@ from Gmail since 14 Dec 00:00 IST (same job as the Team Pulse re-sync). */
const DESRESYNC = { id: "designer-resync-2026-12-15", box: "designer@rugscreation.com", since: Date.parse("2026-12-13T18:30:00Z"),
  tries: 10, gap_ms: 120000, max_rewind: 5000, label: "designer@ since 14 Dec 00:00 IST", note: "re-reading designer@ from 14 Dec 00:00 IST" };
if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpResyncJob(DESRESYNC).catch((e) => log("one-time job", DESRESYNC.id, "error:", e.message)), 75000);
`);
fs.writeFileSync(f, s); console.log("patched");
