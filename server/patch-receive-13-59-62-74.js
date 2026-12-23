// 23 Dec 2026. 13: "now" in the mail list is the time BEFORE the database was read, so nothing falls between two refreshes.
// 59: more than 5,000 mails in one period are all listed. 62: drafts are not fetched (they showed as sent).
// 74: the lock is renewed while a job runs, so a second receiving job cannot start after 65 s.
// node server/patch-receive-13-59-62-74.js
const fs = require("fs"), D = "server/local-server/";
const edit = (file, fn) => { let s = fs.readFileSync(D + file, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(file + ": not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
  fn(rep); fs.writeFileSync(D + file, crlf ? s.replace(/\n/g, "\r\n") : s); };
if (fs.readFileSync(D + "rugs-mail.bundle.mjs", "utf8").includes("var LOCK_BEAT")) { console.log("already done"); process.exit(0); }
edit("rugs-mail.bundle.mjs", rep => {
  rep("`after:${from} before:${to} -in:chats -in:spam -in:trash`", "`after:${from} before:${to} -in:chats -in:spam -in:trash -in:drafts`");
  rep("`after:${afterS} -in:chats -in:spam -in:trash`", "`after:${afterS} -in:chats -in:spam -in:trash -in:drafts`");
  rep("  } while (pt && ids.length < 5e3);\n  const have", "  } while (pt && ids.length < 5e4);\n  const have");
  rep("  let saved = 0, complete = true;\n  /* __db51", "  let saved = 0, complete = !pt;   /* __all59: never call a period finished while Gmail has more pages */\n  /* __db51");
  rep("for (let i = 0; i < 10; i++) {\n    const j = await gmail(tok, `messages?maxResults=500", "for (let i = 0; i < 100; i++) {\n    const j = await gmail(tok, `messages?maxResults=500");
  rep('    case "list": {\n', '    case "list": {\n      const asked = Date.now();   /* __asked13 */\n');
  rep("mailboxes: boxesState || [], now: Date.now() };", "mailboxes: boxesState || [], now: asked };");
  const a = 'async function takeLock() {\n';
  rep(a, "var LOCK_BEAT = null;   /* __lock74: the running job keeps renewing its lock; after 10 minutes it is taken as stuck */\n" + a + "  if (LOCK_BEAT) return false;\n");
  rep('.lt("updated_at", new Date(Date.now() - 65e3).toISOString()).select("key");\n  return !!(data && data.length);', `.lt("updated_at", new Date(Date.now() - 65e3).toISOString()).select("key");
  if (!(data && data.length)) return false;
  const since = Date.now();
  const beat = LOCK_BEAT = setInterval(async () => {
    if (Date.now() - since > 6e5) { clearInterval(beat); if (LOCK_BEAT === beat) LOCK_BEAT = null; return; }
    try { await sb.from("rm_settings").update({ updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("key", "sync_lock"); } catch {}
  }, 2e4);
  return true;`);
  rep("async function freeLock() {\n", "async function freeLock() {\n  clearInterval(LOCK_BEAT);\n  LOCK_BEAT = null;\n");
});
edit("rugs-mail-list.bundle.mjs", rep => {
  rep("    const since = p.since ? new Date(Number(p.since) - 5e3).toISOString() : null;\n", "    const asked = Date.now();   /* __asked13 */\n    const since = p.since ? new Date(Number(p.since) - 5e3).toISOString() : null;\n");
  rep("mailboxes: mb || [], now: Date.now(), history_", "mailboxes: mb || [], now: asked, history_");
});
console.log("patched");
