/* 25 Dec 2026 - Codex #137, #138: a database error while saving folders/prefs or a thread change is an error,
   not "ok"; Gmail is written only after the local save worked. Patches server/local-server/rugs-mail.bundle.mjs. */
const fs = require('fs'); const f = 'server/local-server/rugs-mail.bundle.mjs';
let s = fs.readFileSync(f, 'utf8');
const CRLF = s.includes('\r\n');
if (CRLF) s = s.split('\r\n').join('\n');
if (s.includes('__speed4')) { console.log('already patched'); process.exit(0); }
function rep(a, b) { if (!s.includes(a)) throw new Error('anchor not found: ' + a); s = s.replace(a, () => b); }
rep('      await sb.from("rm_users").update({ prefs }).eq("id", u.id);\n      return { ok: true, prefs };',
    '      { const { error: __speed4 } = await sb.from("rm_users").update({ prefs }).eq("id", u.id); if (__speed4) throw new E("Could not save your settings - please try again", 503); }\n      return { ok: true, prefs };');
rep('          await sb.from("rm_threads").update(patch).eq("mailbox", c.mailbox).eq("gmail_thread_id", c.threadId);\n        }\n        if (before) {',
    '          { const { error: __speed4 } = await sb.from("rm_threads").update(patch).eq("mailbox", c.mailbox).eq("gmail_thread_id", c.threadId); if (__speed4) throw new E("Could not save this change - please try again", 503); }\n        }\n        if (before) {');
fs.writeFileSync(f, CRLF ? s.split('\n').join('\r\n') : s);
console.log('patched');
