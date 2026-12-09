// 9 Dec 2026: team rules ("Create rule…", "Always move mail from this sender…") never caught mail from a colleague
// (for example mis@rugscreation.com), because a rule only looked at the conversation's OUTSIDE contact
// (counterpart_email), and a mail from our own domain has none. Now a rule's "sender contains" also checks
// who actually sent the mails in the conversation. Run once: node server/patch-rules-colleague-sender.js
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, 'local-server', 'rugs-mail.bundle.mjs');
let s = fs.readFileSync(f, 'utf8');
if (s.includes('__rulecolleague')) { console.log('already patched'); process.exit(0); }
const a = `    const em = low(t.counterpart_email), dom = em.split("@")[1] || "", patch = { rules_checked: true };`;
const b = `    const em = low(t.counterpart_email), dom = em.split("@")[1] || "", patch = { rules_checked: true };
    /* __rulecolleague 9 Dec 2026: the real senders of this conversation, so a rule for a colleague's address works too */
    let senders = "";
    if (rules.some((r) => r && !r.off && r.from)) {
      try { const { data: fm } = await sb.from("rm_messages").select("from_email,from_name").eq("mailbox", t.mailbox).eq("gmail_thread_id", t.gmail_thread_id).order("sent_at", { ascending: true }).limit(20);
        senders = (fm || []).map((x) => low(x.from_email) + " " + low(x.from_name)).join(" | "); } catch { }
    }`;
const c = `      if (r.from && !(em.includes(low(r.from)) || low(t.counterpart_name).includes(low(r.from)))) continue;`;
const d = `      if (r.from && !(em.includes(low(r.from)) || low(t.counterpart_name).includes(low(r.from)) || senders.includes(low(r.from)))) continue;`;
for (const [x, y] of [[a, b], [c, d]]) { if (s.split(x).length !== 2) throw new Error('not found once: ' + x.slice(0, 60)); s = s.replace(x, () => y); }
fs.writeFileSync(f, s); console.log('patched');
