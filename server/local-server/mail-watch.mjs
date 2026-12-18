/* mail-watch.mjs - 18 Dec 2026. Loaded by server.mjs inside try/catch, so a bug here can NEVER stop the mail server.
   1) records the exact minute every mail was SAVED in the app (a small trigger table, rm_msg_seen)
   2) every minute copies the last hours of mails (+ who owns them, folder, unread) and every open / action
      to two tables in the company cloud database (rm_trace_msgs, rm_trace_events) so any mail can be traced from anywhere
   3) watchdog: if no mailbox has synced for 10 minutes the server restarts itself (run-server.bat starts it again in 3 s),
      at most once every 30 minutes. Nothing here changes, moves or deletes any mail. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const flag = path.join(here, ".watch-restart");
let L = console.log, pool = null, H = null, lastAlertAt = 0, lastRec = 0, stallSince = 0, lastErrAt = 0;

async function ensureLocal() {
  await pool.query(`create table if not exists public.rm_msg_seen (mailbox text not null, gmail_id text not null, saved_at timestamptz not null default now(), primary key (mailbox, gmail_id))`);
  await pool.query(`create or replace function public.rm_msg_seen_fn() returns trigger language plpgsql as $$ begin
      begin insert into public.rm_msg_seen(mailbox, gmail_id) values (new.mailbox, new.gmail_id) on conflict do nothing; exception when others then null; end; return new; end $$`);
  const t = await pool.query(`select 1 from pg_trigger where tgname='rm_msg_seen_t' and not tgisinternal`);
  if (!t.rows.length) await pool.query(`create trigger rm_msg_seen_t after insert on public.rm_messages for each row execute function public.rm_msg_seen_fn()`);
}
function rest(table, rows, conflict) {
  const base = (process.env.SUPABASE_URL || "").replace(/[/]+$/, ""), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return Promise.resolve(false);
  return fetch(`${base}/rest/v1/${table}?on_conflict=${conflict}`, { method: "POST", signal: AbortSignal.timeout(20000),
    headers: { "content-type": "application/json", apikey: key, authorization: "Bearer " + key, prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows) }).then(async (r) => { if (!r.ok) throw new Error(table + " -> " + r.status + " " + (await r.text()).slice(0, 160)); return true; });
}
async function push(table, rows, conflict) { for (let i = 0; i < rows.length; i += 200) await rest(table, rows.slice(i, i + 200), conflict); }
const ev = (kind, text) => ({ kind, mailbox: "", thread_id: "", user_id: "", user_name: "server", at: new Date().toISOString(), text });

async function tick() {
  /* watchdog */
  const s = (await pool.query(`select max(last_sync) m, count(*)::int n from public.rm_mailboxes where status='live'`)).rows[0];
  if (s && s.n && s.m) {
    const age = (Date.now() - new Date(s.m).getTime()) / 60000;
    if (age > 10) {
      if (!stallSince) { stallSince = Date.now(); await push("rm_trace_events", [ev("sync_stall", `no mailbox has synced for ${age.toFixed(0)} min`)], "kind,mailbox,thread_id,user_id,at").catch(() => {}); L("mail-watch: sync stalled", age.toFixed(0), "min"); }
      let lastR = 0; try { lastR = Number(fs.readFileSync(flag, "utf8")) || 0; } catch {}
      if (Date.now() - lastR > 30 * 60000) {
        try { fs.writeFileSync(flag, String(Date.now())); } catch {}
        await push("rm_trace_events", [ev("watch_restart", `sync stalled ${age.toFixed(0)} min - server restarted by the watchdog`)], "kind,mailbox,thread_id,user_id,at").catch(() => {});
        L("mail-watch: restarting the server to clear the stalled sync"); setTimeout(() => process.exit(0), 500); return;
      }
    } else if (stallSince) { await push("rm_trace_events", [ev("sync_ok", `sync running again after ${((Date.now() - stallSince) / 60000).toFixed(0)} min`)], "kind,mailbox,thread_id,user_id,at").catch(() => {}); stallSince = 0; }
  }
  /* copy the last 3 hours of mails with their current state */
  const m = (await pool.query(`select m.mailbox, m.gmail_id, m.gmail_thread_id thread_id, m.direction, m.from_email, left(m.to_text,200) to_text, left(m.subject,200) subject, m.sent_at,
      s.saved_at, case when s.saved_at is null then null else greatest(0, extract(epoch from (s.saved_at - m.sent_at)))::int end lag_s,
      t.dept_id, t.owner_id, t.folder, t.unread
    from public.rm_messages m left join public.rm_msg_seen s on s.mailbox=m.mailbox and s.gmail_id=m.gmail_id
    left join public.rm_threads t on t.mailbox=m.mailbox and t.gmail_thread_id=m.gmail_thread_id
    where coalesce(s.saved_at, m.sent_at) > now() - interval '3 hours' order by m.sent_at desc limit 1500`)).rows;
  if (m.length) await push("rm_trace_msgs", m, "mailbox,gmail_id");
  /* every action and every open in the last 10 minutes */
  const a = (await pool.query(`select 'act:'||a.kind kind, a.mailbox, a.gmail_thread_id thread_id, coalesce(a.user_id,'') user_id, u.name user_name, a.at, left(a.text,200) text
      from public.rm_activity a left join public.rm_users u on u.id=a.user_id where a.at > now() - interval '10 minutes'
    union all select 'open', p.mailbox, p.gmail_thread_id, coalesce(p.user_id,''), u.name, p.at, null
      from public.rm_presence p left join public.rm_users u on u.id=p.user_id where p.at > now() - interval '10 minutes'`)).rows;
  if (a.length) await push("rm_trace_events", a.map((r) => ({ ...r, mailbox: r.mailbox || "", thread_id: r.thread_id || "" })), "kind,mailbox,thread_id,user_id,at");
}

/* every 5 minutes: ask Gmail what arrived in the last 3 hours and import anything Rugs Email does not have (the "reconcile" action).
   A mail that had to be imported late is written to rm_trace_events as "gmail_gap" and ONE alert mail (at most every 30 min) goes to marketing@. */
async function call(body) {
  const k = (await pool.query("select value#>>'{}' as v from public.rm_settings where key='cron_key'")).rows[0]?.v;
  if (!k || !H) return null;
  const res = await H(new Request("http://localhost/", { method: "POST", body: JSON.stringify({ ...body, cron_key: k }) }));
  const txt = await res.text();
  if (res.status !== 200) throw new Error("reconcile -> " + res.status + " " + txt.slice(0, 160));
  try { return JSON.parse(txt); } catch { return null; }
}
async function reconcile() {
  const start = new Date();
  const r = await call({ action: "reconcile", hours: 3 });
  if (!Array.isArray(r)) return;
  const errs = r.filter((x) => x.error);
  const late = (await pool.query(`select m.mailbox, m.from_email, left(m.subject,100) subject, m.sent_at, s.saved_at
      from public.rm_messages m join public.rm_msg_seen s on s.mailbox=m.mailbox and s.gmail_id=m.gmail_id
      where s.saved_at >= $1 and m.sent_at < $1::timestamptz - interval '8 minutes' and m.direction='in' order by m.sent_at limit 50`, [start])).rows;
  const evs = late.map((x) => ({ kind: "gmail_gap", mailbox: x.mailbox, thread_id: "", user_id: String(x.from_email || "").slice(0, 80), user_name: "reconcile", at: new Date(x.sent_at).toISOString(),
    text: `${x.from_email} | ${x.subject} | arrived in Gmail ${new Date(x.sent_at).toISOString()}, imported ${new Date(x.saved_at).toISOString()}` }));
  errs.forEach((x) => evs.push({ kind: "reconcile_error", mailbox: x.mailbox, thread_id: "", user_id: "", user_name: "reconcile", at: new Date().toISOString(), text: x.error }));
  if (evs.length) await push("rm_trace_events", evs, "kind,mailbox,thread_id,user_id,at").catch(() => {});
  if (late.length) {
    L("mail-watch: imported", late.length, "mail(s) that Rugs Email had missed");
    if (Date.now() - lastAlertAt > 30 * 60000) {
      lastAlertAt = Date.now();
      const esc = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
      const rows = late.map((x) => `<tr><td>${esc(x.mailbox)}</td><td>${esc(x.from_email)}</td><td>${esc(x.subject)}</td><td>${new Date(x.sent_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td><td>${new Date(x.saved_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td></tr>`).join("");
      await call({ action: "reconcile", alert: { subject: `Rugs Email: ${late.length} mail(s) were in Gmail but missing - now imported`,
        html: `<p>These mails reached Gmail but were not in Rugs Email. They have been imported now.</p><table border="1" cellpadding="5" style="border-collapse:collapse"><tr><th>Mailbox</th><th>From</th><th>Subject</th><th>In Gmail at</th><th>Imported at</th></tr>${rows}</table>` } }).catch((e) => L("mail-watch alert mail failed:", e.message));
    }
  }
}
export function start(o) {
  L = o.log || console.log; pool = o.pool; H = o.handler || null;
  ensureLocal().then(() => L("mail-watch: delivery log ready")).catch((e) => L("mail-watch: trigger not set up:", e.message));
  let busy = false;
  const run = async () => { if (busy) return; busy = true; try { await tick(); } catch (e) { if (Date.now() - lastErrAt > 600000) { lastErrAt = Date.now(); L("mail-watch error:", e.message); } } finally { busy = false; } };
  setTimeout(run, 45000); setInterval(run, 60000);
  let busy2 = false;
  const rec = async () => { if (busy2 || !H) return; busy2 = true; try { await reconcile(); } catch (e) { L("mail-watch reconcile error:", e.message); } finally { busy2 = false; } };
  setTimeout(rec, 120000); setInterval(rec, 300000);
  L("mail-watch started (copies mail trace to the cloud every minute; restarts a stalled sync)");
}
