// 8 Dec 2026: every cron tick (30 s) the server re-reads up to 5 of OUR sent mails that were stored with no text and no snippet
// (the "(no text)" case: Gmail could not be read right after sending) from Gmail and saves them properly. Each mail is tried once
// per server start. Touches only body_text / snippet / attachments info of those rows via the normal saveMessage.
const fs=require('fs');const B='server/local-server/rugs-mail.bundle.mjs';let s=fs.readFileSync(B,'utf8');
if(s.includes('__repairEmptyOut')){console.log('already patched');process.exit(0)}
const FN=`
/* __repairEmptyOut 8 Dec 2026 */
var REPAIR_TRIED = /* @__PURE__ */ new Set();
async function repairEmptyOut() {
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const { data } = await sb.from("rm_messages").select("mailbox,gmail_id,gmail_thread_id,snippet,body_text").eq("direction", "out").eq("body_text", "").gt("sent_at", since).order("sent_at", { ascending: false }).limit(60);
  const todo = (data || []).filter((r) => !String(r.snippet || "").trim() && !REPAIR_TRIED.has(r.mailbox + "|" + r.gmail_id)).slice(0, 5);
  const threads = /* @__PURE__ */ new Map();
  for (const r of todo) {
    REPAIR_TRIED.add(r.mailbox + "|" + r.gmail_id);
    try {
      const rt = await gToken(r.mailbox, READ);
      const full = await gmail(rt, "messages/" + r.gmail_id + "?format=full");
      await saveMessage(r.mailbox, full, null);
      threads.set(r.mailbox + "|" + r.gmail_thread_id, r);
    } catch (e) {
    }
  }
  for (const r of threads.values()) {
    try {
      await rebuildThread(r.mailbox, r.gmail_thread_id, false);
    } catch (e) {
    }
  }
  return todo.length;
}
`;
const A='async function rebuildThread(box, tid, newIn) {';
if(s.split(A).length!==2){console.log('anchor not unique');process.exit(1)}
s=s.replace(A,()=>FN+A);
const C='      return await cronRun(t0);';
if(s.split(C).length!==2){console.log('cron anchor not unique');process.exit(1)}
s=s.replace(C,()=>'      { const __r = await cronRun(t0); try { await repairEmptyOut(); } catch (e) {} return __r; }');
fs.writeFileSync(B,s);console.log('patched');
