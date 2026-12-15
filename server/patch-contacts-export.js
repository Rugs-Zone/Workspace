// patch-contacts-export.js - 15 Dec 2026 (Priyanshu): one-time export of every outside contact who wrote to ANY Rugs Email
// mailbox (same idea as the Contacts page: incoming senders, not @rugscreation.com). Read only on the mail database; the list is
// copied to the Workspace (Supabase) table rm_contacts_export so it can be handed over as a spreadsheet. Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "local-server", "server.mjs");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__contactsexport")) { console.log("already patched"); process.exit(0); }
const A = 'if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpTraceJob(TPTRACE).catch((e) => log("one-time job", TPTRACE.id, "error:", e.message)), 3 * 60000);\n';
if (s.split(A).length !== 2) throw new Error("anchor not found once");
s = s.replace(A, A + `/* __contactsexport 15 Dec 2026: every outside sender across all mailboxes -> Workspace table rm_contacts_export. Read only here. */
const CTEXPORT = { id: "contacts-export-2026-12-15" };
const CT_SQL = \`select lower(m.from_email) email,
    (array_agg(m.from_name order by m.sent_at desc) filter (where coalesce(m.from_name,'') <> ''))[1] as name,
    split_part(lower(m.from_email), '@', 2) domain, count(*)::int mails, min(m.sent_at) first_at, max(m.sent_at) last_at,
    string_agg(distinct lower(m.mailbox), ', ') mailboxes, string_agg(distinct u.name, ', ') owners,
    bool_or(lower(m.from_email) ~ '(no-?reply|mailer-daemon|postmaster|bounce|notification|newsletter|alerts?@|news@|marketing@|info@.*(linkedin|facebook|google))') automatic
  from public.rm_messages m
  left join public.rm_threads t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id
  left join public.rm_users u on u.id = t.owner_id
  where m.direction = 'in' and m.from_email like '%@%' and lower(m.from_email) not like '%@rugscreation.com'
  group by 1\`;
async function contactsExportJob(j) {
  const mark = "job_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  await put(pool, mark, { at: new Date().toISOString(), summary: "started" });
  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Workspace link (SUPABASE_URL / key) not set in .env");
    const rows = (await pool.query(CT_SQL)).rows;
    const url = process.env.SUPABASE_URL.replace(/[/]+$/, "") + "/rest/v1/rm_contacts_export";
    const hd = { "content-type": "application/json", apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY, prefer: "resolution=merge-duplicates,return=minimal" };
    let sent = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500).map((r) => ({ ...r, name: r.name ? String(r.name).slice(0, 200) : null, exported_at: new Date().toISOString() }));
      const r = await fetch(url, { method: "POST", headers: hd, body: JSON.stringify(part) });
      if (!r.ok) throw new Error("Workspace upload " + r.status + " " + (await r.text()).slice(0, 200));
      sent += part.length;
    }
    const summary = "contacts export: " + rows.length + " outside senders across all mailboxes, " + sent + " copied to Workspace table rm_contacts_export";
    await put(pool, mark, { at: new Date().toISOString(), summary });
    log("one-time job", j.id, "-", summary);
  } catch (e) { await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + String(e.message || e).slice(0, 300) }); log("contacts export FAILED:", e.message); }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => contactsExportJob(CTEXPORT).catch((e) => log("one-time job", CTEXPORT.id, "error:", e.message)), 120000);
`);
fs.writeFileSync(f, s); console.log("patched");
