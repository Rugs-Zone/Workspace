// 22 Dec 2026: ONE missing-mail check. gapCheck (24 h, up to 7 days, takes the sync lock only when it has something to fetch) stays;
// the 18 Dec "reconcile" import (3 h, held the sync lock for every mailbox every 5 min) is gone. mail-watch.mjs now reads gapCheck's
// result and does the trace lines and the alert mail. Run once: node server/patch-one-gapcheck.js
const fs = require("fs"), D = "server/local-server/";
const lf = (t) => t.replace(/\r\n/g, "\n");
const edit = (f, list) => { const raw = fs.readFileSync(D + f, "utf8"), crlf = raw.includes("\r\n"); let s = lf(raw); if (s.includes("__onegap")) return console.log(f, "already done");
  for (const [a, b] of list) { if (s.split(a).length !== 2) throw new Error(f + " not found exactly once: " + a.slice(0, 90)); s = s.replace(a, () => b); } fs.writeFileSync(D + f, crlf ? s.replace(/\n/g, "\r\n") : s); console.log(f, "patched"); };
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error("cut: " + a.slice(0, 60)); return s.slice(i, j); };
const bun = lf(fs.readFileSync(D + "rugs-mail.bundle.mjs", "utf8"));
edit("rugs-mail.bundle.mjs", [
  ["        rec.fixed = done.size;\n", "        rec.fixed = done.size; rec.fixed_ids = [...done];   /* __onegap 22 Dec 2026: mail-watch.mjs reports these */\n"],
  ["compare Gmail with Rugs Email for the last few hours and import what is missing (cron key only); can also send ONE alert mail to marketing@", "only sends the missing-mail ALERT to marketing@ (cron key only). The import part is gone since 22 Dec: gapCheck is the one check"],
  [bun.includes("__onegap") ? "" : cut(bun, `    if (!await takeLock()) return [{ skipped: "another sync is still running" }];\n    try {\n      const nowS`, `  if (a === "cron") {`), `    throw new E("nothing to do", 400);\n  }\n`],
]);
const mw = lf(fs.readFileSync(D + "mail-watch.mjs", "utf8"));
edit("mail-watch.mjs", [
  ["lastAlertAt = 0, lastRec = 0,", "lastAlertAt = 0, lastGap = \"\", waiting = [],"],
  [mw.includes("__onegap") ? "" : cut(mw, "/* every 5 minutes: ask Gmail", "async function call(body)"),
   `/* __onegap 22 Dec 2026: the missing-mail check itself is gapCheck (every 5 min, see rugs-mail.bundle.mjs). Here its result is only REPORTED:
   a mail it had to fetch is written to rm_trace_events as "gmail_gap" and goes into an alert mail to marketing@ (at most one every 30 min;
   what is found in between waits for the next one). */
`],
  [mw.includes("__onegap") ? "" : cut(mw, "async function reconcile() {", "export function start(o)"),
   `export async function reportGap(now = Date.now()) {
  const g = (await pool.query("select value from public.rm_settings where key='gap_check'")).rows[0]?.value;
  if (g && g.at && g.at !== lastGap) {
    const boxes = Object.entries(g.boxes || {}).filter(([, r]) => r && !r.skipped);   /* a skipped mailbox carries last round's numbers */
    const ids = boxes.flatMap(([b, r]) => (r.fixed_ids || []).map((id) => [b, id]));
    const evs = boxes.filter(([, r]) => r.error).map(([b, r]) => ({ kind: "reconcile_error", mailbox: b, thread_id: "", user_id: "", user_name: "gapcheck", at: r.checked_at || g.at, text: r.error }));
    if (ids.length) {
      const late = (await pool.query(\`select m.mailbox, m.from_email, left(m.subject,100) subject, m.sent_at, s.saved_at
        from unnest($1::text[], $2::text[]) x(mailbox, gmail_id) join public.rm_messages m on m.mailbox=x.mailbox and m.gmail_id=x.gmail_id
        left join public.rm_msg_seen s on s.mailbox=m.mailbox and s.gmail_id=m.gmail_id
        where m.direction='in' order by m.sent_at\`, [ids.map((x) => x[0]), ids.map((x) => x[1])])).rows.map((x) => ({ ...x, saved_at: x.saved_at || g.at }));
      late.forEach((x) => evs.push({ kind: "gmail_gap", mailbox: x.mailbox, thread_id: "", user_id: String(x.from_email || "").slice(0, 80), user_name: "gapcheck", at: new Date(x.sent_at).toISOString(),
        text: \`\${x.from_email} | \${x.subject} | arrived in Gmail \${new Date(x.sent_at).toISOString()}, imported \${new Date(x.saved_at).toISOString()}\` }));
      waiting.push(...late);
      if (late.length) L("mail-watch: the missing-mail check fetched", late.length, "mail(s) that Rugs Email had missed");
    }
    lastGap = g.at;
    if (evs.length) await push("rm_trace_events", evs, "kind,mailbox,thread_id,user_id,at").catch((e) => L("mail-watch: trace lines not saved:", e.message));
  }
  if (!waiting.length || now - lastAlertAt <= 30 * 60000) return;
  lastAlertAt = now;   /* also after a failure: try again in 30 min, not every minute */
  const list = waiting.slice();
  const esc = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const ist = (d) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
  const rows = list.slice(0, 200).map((x) => \`<tr><td>\${esc(x.mailbox)}</td><td>\${esc(x.from_email)}</td><td>\${esc(x.subject)}</td><td>\${ist(x.sent_at)}</td><td>\${ist(x.saved_at)}</td></tr>\`).join("");
  try {
    await call({ action: "reconcile", alert: { subject: \`Rugs Email: \${list.length} mail(s) were in Gmail but missing - now imported\`,
      html: \`<p>These mails reached Gmail but were not in Rugs Email. They have been imported now.</p><table border="1" cellpadding="5" style="border-collapse:collapse"><tr><th>Mailbox</th><th>From</th><th>Subject</th><th>In Gmail at</th><th>Imported at</th></tr>\${rows}</table>\` } });
    waiting.splice(0, list.length);
  } catch (e) { L("mail-watch alert mail failed:", e.message); }
}
export function setup(o) { L = o.log || console.log; pool = o.pool; H = o.handler || null; }
`],
  ["  L = o.log || console.log; pool = o.pool; H = o.handler || null;\n  ensureLocal()", "  setup(o);\n  ensureLocal()"],
  [`if (busy2 || !H) return; busy2 = true; try { await reconcile(); } catch (e) { L("mail-watch reconcile error:", e.message); }`, `if (busy2 || !H) return; busy2 = true; try { await reportGap(); } catch (e) { if (Date.now() - lastErrAt > 600000) { lastErrAt = Date.now(); L("mail-watch report error:", e.message); } }`],
  ["setTimeout(rec, 120000); setInterval(rec, 300000);", "/* what was found before this start was reported by the run before it */\n  pool.query(\"select value->>'at' a from public.rm_settings where key='gap_check'\").then((r) => { lastGap = r.rows[0]?.a || \"\"; }).catch(() => {}).finally(() => setInterval(rec, 60000));"],
]);
edit("server.mjs", [["const { pending, tries, ...keep } = r || {};", "const { pending, tries, fixed_ids, ...keep } = r || {};   /* __onegap */"]]);
