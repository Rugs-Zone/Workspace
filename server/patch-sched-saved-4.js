// 22 Dec 2026 bug #4: the app showed "Scheduled" even when saving had failed, and the mail was lost.
// Cause: the office server never checked that the save worked, and the app did not look for a saved number.
// Fix: the server answers with an error if nothing was saved; the app says "Scheduled" only when a saved number
// comes back, otherwise the mail stays on screen as not sent ("Try again" keeps everything). No database change.
// Usage: node server/patch-sched-saved-4.js .tmp/email.html server/local-server/rugs-mail.bundle.mjs  (safe to run twice)
const fs = require('fs'); const [app, bundle] = process.argv.slice(2);
function patch(file, edits) {
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes('__sched4')) { console.log('already patched ' + file); return; }
  const crlf = s.includes('\r\n');
  for (let [a, b] of edits) {
    if (crlf) { a = a.replace(/\n/g, '\r\n'); b = b.replace(/\n/g, '\r\n'); }
    const n = s.split(a).length - 1;
    if (n !== 1) { console.error('FAIL: expected 1 match, found ' + n + ' for: ' + a.slice(0, 70)); process.exit(1); }
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(file, s); console.log('patched #4 ' + file);
}
patch(bundle, [
  ['const { data } = await sb.from("rm_scheduled").insert({ user_id: u.id, mailbox: p.payload.mailbox, payload: p.payload, send_at: new Date(at).toISOString() }).select("id").single();\n      return { id: data?.id };',
   'const { data, error } = await sb.from("rm_scheduled").insert({ user_id: u.id, mailbox: p.payload.mailbox, payload: p.payload, send_at: new Date(at).toISOString() }).select("id").single();\n      /* __sched4: no saved number means it is not scheduled - say so */\n      if (error || !data?.id) {\n        console.log("schedule save failed", error?.message || "no id");\n        throw new E("The mail could not be saved - it is NOT scheduled. Please try again.");\n      }\n      return { id: data.id };'],
]);
patch(app, [
  ["payload}).then(()=>{toast('🕒 Scheduled for '+tLong(o.sendAt));dropLocal()}).catch(e=>{m.sending=false;m.failed=true;",
   "payload}).then(r=>{if(!(r&&r.id))throw new Error('the server did not save it. Press Try again.')/* __sched4 */;toast('🕒 Scheduled for '+tLong(o.sendAt));dropLocal()}).catch(e=>{m.sending=false;m.failed=true;m.failErr='Not scheduled: '+(e.message||'');"],
  // no "Sent" pop-up for a mail that is only scheduled
  ["toast(p?'Sent · reminder set 🤝':'Sent ✓');render()}", "if(!t.msgs[t.msgs.length-1].schedAt/* __sched4: not sent yet */)toast(p?'Sent · reminder set 🤝':'Sent ✓');render()}"],
  ["liveSend(nt,nt.msgs[0],false,true);toast('Sent ✓ — it is in Sent');", "liveSend(nt,nt.msgs[0],false,true);if(!nt.msgs[0].schedAt)toast('Sent ✓ — it is in Sent');"],
]);
