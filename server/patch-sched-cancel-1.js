// 22 Dec 2026 bug #1: a cancelled scheduled mail could still be sent.
// Cause: the office server marked a due mail "sending" without checking that the mark took, so a mail cancelled in
// between was sent anyway. Cancel also answered "ok" when it had cancelled nothing.
// Fix: send only if a still-waiting mail was really taken; cancel says so when it is too late; the app then reloads
// the Scheduled list. No database change.
// Usage: node server/patch-sched-cancel-1.js .tmp/email.html server/local-server/rugs-mail.bundle.mjs  (safe to run twice)
const fs = require('fs'); const [app, bundle] = process.argv.slice(2);
function patch(file, edits) {
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('__sched1')) { console.log('already patched ' + file); return; }
  const crlf = s.includes('\r\n');
  for (let [a, b] of edits) {
    if (crlf) { a = a.replace(/\n/g, '\r\n'); b = b.replace(/\n/g, '\r\n'); }
    const n = s.split(a).length - 1;
    if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); }
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(file, s); console.log('patched #1 ' + file);
}
patch(bundle, [
  ['await sb.from("rm_scheduled").update({ status: "sending" }).eq("id", j.id).eq("status", "waiting");\n',
   '/* __sched1: send only a mail we really took while it was still waiting (not one just cancelled) */\n    const claim = await sb.from("rm_scheduled").update({ status: "sending" }).eq("id", j.id).eq("status", "waiting").select("id");\n    if (claim.error) console.log("scheduled claim failed", j.id, claim.error.message);\n    if (claim.error || !claim.data?.length) continue;\n'],
  ['await sb.from("rm_scheduled").update({ status: "cancelled" }).eq("id", p.id).eq("user_id", u.id).eq("status", "waiting");\n      return { ok: true };',
   '/* __sched1: say "ok" only if it really is cancelled */\n      const done = await sb.from("rm_scheduled").update({ status: "cancelled" }).eq("id", p.id).eq("user_id", u.id).eq("status", "waiting").select("id");\n      if (done.error) throw new E("Could not cancel it - please try again");\n      if (done.data?.length) return { ok: true };\n      const { data: cur } = await sb.from("rm_scheduled").select("status").eq("id", p.id).eq("user_id", u.id).maybeSingle();\n      if (cur?.status === "cancelled") return { ok: true };\n      if (!cur) throw new E("That scheduled mail was not found");\n      throw new E(cur.status === "failed" ? "It had already failed - it will not be sent" : "Too late - it is already being sent or was sent");'],
]);
patch(app, [
  ["toast('Cancelled — it will not be sent');draw()}).catch(e=>toast(e.message)))",
   "toast('Cancelled — it will not be sent');draw()}).catch(e=>{toast(e.message);draw()/* __sched1 */}))"],
]);
