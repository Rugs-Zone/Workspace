/* patch-idle-signout.js - 14 Dec 2026 (12 Dec audit R11): a sign-in that has not been used for 7 days ends by itself.
 * Before: a session lasted 14 days whether or not anybody used it, so a shared or forgotten PC stayed signed in.
 * Now server.mjs notes when each session was last used (rm_sessions.last_seen_at, written at most every 10 min per session)
 * and answers 401 to a session idle for IDLE_DAYS (default 7; 7 not 3 so a long weekend or holiday does not wipe a desktop
 * PC's saved mail). Daily users never notice. Off with IDLE_SIGNOUT_OFF=1. Safe to run twice. */
const fs = require("fs"), path = require("path");
const F = path.join(__dirname, "local-server", "server.mjs");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__idle11")) { console.log("patch-idle-signout: already applied"); process.exit(0); }
const rep = (a, b) => { if (h.split(a).length !== 2) throw new Error("not found once: " + a.slice(0, 60)); h = h.replace(a, () => b); };
rep("    let sendKey = null, res = null;",
`    /* __idle11 14 Dec 2026 (audit R11): a sign-in unused for IDLE_DAYS (7) ends by itself. */
    if (typeof pj.token === "string" && pj.token && await idleOut(pj.token)) {
      log("REFUSED", pj.action || rq.url, "-> 401 signed out after", IDLE_DAYS, "days without use");
      rs.writeHead(401, { ...SRV_CORS, "content-type": "application/json" });
      return rs.end(JSON.stringify({ error: "You were signed out because this sign-in was not used for " + IDLE_DAYS + " days. Please sign in again." }));
    }
    let sendKey = null, res = null;`);
rep("async function sessionUser(token) {",
`/* __idle11 helpers: last_seen_at is written at most every 10 min per session; any database problem lets the call through. */
const IDLE_DAYS = Math.max(1, Number(process.env.IDLE_DAYS) || 7);
const IDLE_SEEN = new Map(); let idleCol = null;
async function idleOut(token) {
  if (process.env.IDLE_SIGNOUT_OFF === "1") return false;
  try {
    const th = crypto.createHash("sha256").update(String(token)).digest("hex"), now = Date.now();
    if (now - (IDLE_SEEN.get(th) || 0) < 600000) return false;
    if (idleCol === null) { await pool.query("alter table public.rm_sessions add column if not exists last_seen_at timestamptz"); idleCol = true; }
    const u = await pool.query("update public.rm_sessions set last_seen_at = now() where token_hash = $1 and coalesce(last_seen_at, now()) >= now() - make_interval(days => $2) returning 1", [th, IDLE_DAYS]);
    if (u.rowCount) { if (IDLE_SEEN.size > 5000) IDLE_SEEN.clear(); IDLE_SEEN.set(th, now); return false; }
    const d = await pool.query("delete from public.rm_sessions where token_hash = $1 and last_seen_at < now() - make_interval(days => $2) returning 1", [th, IDLE_DAYS]);
    return d.rowCount > 0;
  } catch (e) { log("idle sign-out check skipped:", e.message); return false; }
}
async function sessionUser(token) {`);
fs.writeFileSync(F, h); console.log("patch-idle-signout: applied");
