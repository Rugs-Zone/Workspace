// patch-designer-check.js - 15 Dec 2026: Jai Mala (Team Designing head) says designer@ mail is auto-given to Mayank / Jatin
// and she does not get outside mail. One-time job: (1) report who is in Team Designing, which automatic rule gave which mail
// to whom (last 3 days) and what Jai Mala can see; (2) if Jai Mala is in Team Designing but not Manager, make her Manager
// (a team head sees all team mail, whoever owns it - R3). Undo key undo_<id>. Safe to run twice.
const fs = require("fs"), path = require("path");
const f = path.join(__dirname, "local-server", "server.mjs");
let s = fs.readFileSync(f, "utf8");
if (s.includes("__designercheck")) { console.log("already patched"); process.exit(0); }
const A = 'if (process.env.ONETIME_OFF !== "1") setTimeout(() => tpTraceJob(TPTRACE).catch((e) => log("one-time job", TPTRACE.id, "error:", e.message)), 3 * 60000);\n';
if (s.split(A).length !== 2) throw new Error("anchor not found once");
s = s.replace(A, A + `/* __designercheck 15 Dec 2026: Team Designing check for Jai Mala. Report: Admin -> Server -> jobs, key report_<id>. */
const DESCHK = { id: "designer-check-2026-12-15", days: 3 };
async function designerCheckJob(j) {
  const mark = "job_" + j.id, rep = "report_" + j.id, undo = "undo_" + j.id;
  if ((await pool.query("select 1 from public.rm_settings where key = $1", [mark])).rowCount) return;
  await put(pool, mark, { at: new Date().toISOString(), summary: "started" });
  const q = async (t, a) => (await pool.query(t, a)).rows;
  const out = { at: new Date().toISOString(), days: j.days };
  try {
    const dep = (await q("select id, name, mailbox from public.rm_departments where lower(mailbox) like 'designer@%' limit 1"))[0];
    if (!dep) throw new Error("no designer@ team found");
    out.team = dep;
    out.members = await q("select id, name, login, role, active, coalesce(on_leave::text,'') on_leave from public.rm_users where dept_id = $1 order by name", [dep.id]);
    out.jai = await q("select u.id, u.name, u.login, u.role, u.active, d.name dept from public.rm_users u left join public.rm_departments d on d.id = u.dept_id where u.name ilike '%jai%mala%' or u.name ilike '%jaimala%' or u.login ilike 'jai%'");
    out.incoming_by_owner = await q(\`select coalesce(u.name, '(nobody)') owner, count(*)::int n from public.rm_threads th left join public.rm_users u on u.id = th.owner_id
      where lower(th.mailbox) = lower($1) and th.last_msg_at >= now() - make_interval(days => $2) and coalesce(th.has_in, true)
        and th.counterpart_email is not null and th.counterpart_email not ilike '%@rugscreation.com' group by 1 order by 2 desc\`, [dep.mailbox, j.days]);
    out.auto_rules = await q(\`select left(a.text, 140) rule, count(*)::int n from public.rm_activity a
      where lower(a.mailbox) = lower($1) and a.kind = 'assign' and a.user_id is null and a.at >= now() - make_interval(days => $2) group by 1 order by 2 desc limit 40\`, [dep.mailbox, j.days]);
    out.last_in = (await q("select max(sent_at) at, count(*)::int n from public.rm_messages where lower(mailbox) = lower($1) and direction = 'in' and sent_at >= now() - make_interval(days => $2)", [dep.mailbox, j.days]))[0];
    for (const p of out.jai) {
      p.mail_to_her_owned_by_others = (await q(\`select count(*)::int n from public.rm_threads th where lower(th.mailbox) = lower($1) and th.owner_id is not null and th.owner_id <> $2
        and th.last_msg_at >= now() - make_interval(days => $3) and exists (select 1 from public.rm_messages m where m.mailbox = th.mailbox and m.gmail_thread_id = th.gmail_thread_id
        and m.direction = 'in' and (m.to_text ilike '%' || $4 || '%' or m.cc_text ilike '%' || $4 || '%'))\`, [dep.mailbox, p.id, j.days, String(p.login || "").toLowerCase()]))[0].n;
    }
    /* fix: the team head becomes Manager of her own team so mail a colleague owns is not hidden from her */
    const fix = out.jai.filter((p) => p.active && p.dept === dep.name && p.role !== "Manager" && p.role !== "Admin");
    if (fix.length === 1) {
      await put(pool, undo, { at: new Date().toISOString(), user_id: fix[0].id, role_was: fix[0].role, note: "update rm_users set role = <role_was> where id = <user_id>" });
      await pool.query("update public.rm_users set role = 'Manager' where id = $1", [fix[0].id]);
      out.fixed = fix[0].name + " was " + fix[0].role + ", now Manager of " + dep.name;
    } else out.fixed = fix.length ? "more than one Jai Mala found - nothing changed" : "no role change needed";
    const own = out.incoming_by_owner.map((r) => r.owner + " " + r.n).join(", ");
    const jai = out.jai.map((p) => p.name + " (" + p.login + ", " + p.role + ", " + (p.dept || "no team") + ", mail to her owned by others " + p.mail_to_her_owned_by_others + ")").join("; ");
    out.summary = "designer@ last " + j.days + " days: outside mail by owner - " + (own || "none") + " | Jai Mala: " + (jai || "NOT FOUND") + " | " + out.fixed + " | top rule: " + ((out.auto_rules[0] && out.auto_rules[0].rule + " x" + out.auto_rules[0].n) || "none");
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: out.summary, report_key: rep, undo_key: undo });
    log("designer check -", out.summary);
  } catch (e) {
    out.error = String(e.message || e).slice(0, 300);
    await put(pool, rep, out);
    await put(pool, mark, { at: new Date().toISOString(), summary: "FAILED: " + out.error, report_key: rep });
    log("designer check FAILED:", out.error);
  }
}
if (process.env.ONETIME_OFF !== "1") setTimeout(() => designerCheckJob(DESCHK).catch((e) => log("one-time job", DESCHK.id, "error:", e.message)), 90000);
`);
fs.writeFileSync(f, s); console.log("patched");
