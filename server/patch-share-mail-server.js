// 7 Dec 2026: manager shares a conversation with chosen team members (they get a copy in their Inbox).
// Stored in rm_settings.shared_msgs as { "<mailbox>|<gmail thread id>": { by, at, to:[user ids] } }.
// Sent to every app at boot (SHARED_KEYS); written only by this action (ADMIN_KEYS blocks saveSetting).
const fs = require('fs');
const f = process.argv[2];
let s = fs.readFileSync(f, 'utf8');
if (s.includes('case "shareMsg"')) { console.log('already patched'); process.exit(0); }
const rep = (a, b) => { const c = s.split(a).length - 1; if (c !== 1) throw new Error('expected 1 of ' + a + ' found ' + c); s = s.replace(a, b); };
rep('"mail_rules", "hidden_msgs"];\nvar ADMIN_KEYS', '"mail_rules", "hidden_msgs", "shared_msgs"];\nvar ADMIN_KEYS');
rep('"mgr_first_boxes", "mail_rules", "hidden_msgs"];\nasync function log', '"mgr_first_boxes", "mail_rules", "hidden_msgs", "shared_msgs"];\nasync function log');
rep('    case "getSetting": {', `    case "shareMsg": {
      /* __sharemail 7 Dec 2026 */
      if (!p.mailbox || !p.threadId) throw new E("Which mail?", 400);
      if (!["Manager", "Lead", "CRM", "Admin"].includes(u.role)) throw new E("Only a manager can share a mail", 403);
      await threadAccess(u, p.mailbox, p.threadId, "full");
      const key = String(p.mailbox).toLowerCase() + "|" + String(p.threadId);
      const { data: cur } = await sb.from("rm_settings").select("value").eq("key", "shared_msgs").maybeSingle();
      const all = cur && cur.value && typeof cur.value === "object" && !Array.isArray(cur.value) ? cur.value : {};
      let to = [];
      if (!p.undo) {
        const ids = (Array.isArray(p.to) ? p.to : []).map(String).slice(0, 40);
        const { data: us } = await sb.from("rm_users").select("id").in("id", ids);
        to = (us || []).map((x) => x.id).filter((id) => id !== u.id);
        if (!to.length) throw new E("Pick at least one person", 400);
        const before = all[key] && Array.isArray(all[key].to) ? all[key].to : [];
        to = Array.from(new Set(before.concat(to)));
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const rr = p.undo
        ? await pool.query("update rm_settings set value = coalesce(value,'{}'::jsonb) - $1::text, updated_at = now() where key = 'shared_msgs' returning value", [key])
        : await pool.query("insert into rm_settings (key, value, updated_at) values ('shared_msgs', jsonb_build_object($1::text, $2::jsonb), now()) on conflict (key) do update set value = (case when jsonb_typeof(rm_settings.value) = 'object' then rm_settings.value else '{}'::jsonb end) || jsonb_build_object($1::text, $2::jsonb), updated_at = now() returning value", [key, JSON.stringify({ by: u.id, at: nowIso, to })]);
      const v = (rr.rows[0] && rr.rows[0].value) || {};
      try { await log(p.mailbox, p.threadId, u.id, "note", (p.undo ? "Sharing was withdrawn by " : "Shared with " + to.length + " team member(s) by ") + u.name); } catch (e) { }
      return { ok: true, shared: v };
    }
    case "getSetting": {`);
fs.writeFileSync(f, s);
console.log('server shareMsg patched');
