/* patch-speed-labels.js - 29 Dec 2026, speed item 2.
   The Gmail history check (historySync) made ONE database call per mail to save its labels, then 2 reads and
   1 write per conversation, plus 1 call per note (about 1000 calls for 200 archived conversations).
   Now: mails that get the same labels are saved in ONE call; conversations are read in groups of 100 (their mails paged
   past the 1000-row limit, so a read mark can never be missed); conversations that get the same change are saved in ONE
   call; the notes are written in one insert. The rules (R13k trash rule, own mail never makes it unread, restore, archive)
   are copied unchanged. A database error still stops the round before the saved place moves on.
   Run: node server/patch-speed-labels.js   (tested by server/test-speed-labels.mjs) */
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs";
let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); if (crlf) g = g.replace(/\r\n/g, "\n");
if (g.includes("__speed2")) { console.log("already done"); process.exit(0); }
const A = "    const tids = /* @__PURE__ */ new Set();\n    const all = [...msgs];\n", B = "    messages += msgs.size;\n";
const i = g.indexOf(A), j = g.indexOf(B, i);
if (i < 0 || j < 0 || g.split(A).length !== 2) throw new Error("history block not found exactly once");
const old = g.slice(i, j);
for (const must of ["__r13k58", "restored from Trash in Gmail", "archived in Gmail", "moved back to Inbox in Gmail", "isOwn(", "changed++;"]) if (!(old + g.slice(i - 3000, i)).includes(must)) throw new Error("old block changed, missing: " + must);
const NEW = String.raw`    const tids = /* @__PURE__ */ new Set();
    const all = [...msgs];
    /* __speed2 29 Dec 2026: mails that get the same labels are saved in ONE call (was one call per mail) */
    {
      const same = /* @__PURE__ */ new Map();
      for (const [id, m] of all) {
        const lk = JSON.stringify(m.labels);
        (same.get(lk) || same.set(lk, { labels: m.labels, ids: [] }).get(lk)).ids.push(id);
      }
      for (const s of same.values()) for (let i = 0; i < s.ids.length; i += 200) {
        const { data } = dbUp(await sb.from("rm_messages").update({ labels: s.labels }).eq("mailbox", box).in("gmail_id", s.ids.slice(i, i + 200)).select("gmail_id"));
        for (const r of data || []) tids.add(msgs.get(r.gmail_id).tid);
      }
    }
    const tlist = [...tids];
    const patches = /* @__PURE__ */ new Map(), notes = [];
    let changedHere = 0;
    for (let i = 0; i < tlist.length; i += 100) {
      const part = tlist.slice(i, i + 100);
      /* one read for the conversations, one (paged: the database gives 1000 rows at most) for all their mails */
      const { data: trows } = dbUp(await sb.from("rm_threads").select("gmail_thread_id,folder,prev_folder,unread").eq("mailbox", box).in("gmail_thread_id", part));
      const tmap = new Map((trows || []).map((r) => [r.gmail_thread_id, r]));
      const mrows = [];
      for (let f = 0; ; f += 1e3) {
        const { data: pg } = dbUp(await sb.from("rm_messages").select("gmail_thread_id,direction,from_email,labels").eq("mailbox", box).in("gmail_thread_id", part).order("gmail_id").range(f, f + 999));
        mrows.push(...pg || []);
        if (!pg || pg.length < 1e3) break;
      }
      const byT = /* @__PURE__ */ new Map();
      for (const x of mrows) (byT.get(x.gmail_thread_id) || byT.set(x.gmail_thread_id, []).get(x.gmail_thread_id)).push(x);
      for (const tid of part) {
        const t = tmap.get(tid);
        if (!t) continue;
        const ms = byT.get(tid) || [];
        const patch = {};
        const unread = ms.some((x) => x.direction === "in" && !isOwn(String(x.from_email || "").toLowerCase()) && (x.labels || []).includes("UNREAD"));
        if (unread !== !!t.unread) patch.unread = unread;
        let folder2 = t.folder || "inbox", prev = t.prev_folder, note = "";
        for (const e of ev.get(tid) || []) {
          /* R13k (10 Dec 2026, Priyanshu): a mail deleted in GMAIL is NOT deleted in Rugs Email - it stays
             where it is until somebody deletes it in Rugs Email. (Restoring from Gmail Trash still works.) */
          if (e === "TRASH+") {
            continue;
          } else if (e === "TRASH-" && folder2 === "deleted") {
            folder2 = prev && prev !== "deleted" ? prev : "inbox";
            note = "restored from Trash in Gmail";
          } else if (e === "INBOX-" && folder2 === "inbox") {
            prev = "inbox";
            folder2 = "archive";
            note = "archived in Gmail";
          } else if (e === "INBOX+" && (folder2 === "archive" || folder2 === "deleted")) {
            prev = folder2;
            folder2 = "inbox";
            note = "moved back to Inbox in Gmail";
          }
        }
        if (folder2 !== (t.folder || "inbox")) {
          patch.folder = folder2;
          patch.prev_folder = prev;
        }
        if (Object.keys(patch).length) {
          const pk = JSON.stringify(patch);
          (patches.get(pk) || patches.set(pk, { patch, tids: [] }).get(pk)).tids.push(tid);
          if (note) notes.push({ mailbox: box, gmail_thread_id: tid, user_id: null, kind: "n", text: "Changed in Gmail: " + note });
          changedHere++;
        }
      }
    }
    /* conversations that get the same change are saved in ONE call */
    for (const pg of patches.values()) for (let i = 0; i < pg.tids.length; i += 200) {
      dbUp(await sb.from("rm_threads").update({ ...pg.patch, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("mailbox", box).in("gmail_thread_id", pg.tids.slice(i, i + 200)));
    }
    for (let i = 0; i < notes.length; i += 200) await sb.from("rm_activity").insert(notes.slice(i, i + 200));
    changed += changedHere;
`;
g = g.slice(0, i) + NEW + g.slice(j);
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g);
console.log("patched history block (" + old.length + " -> " + NEW.length + " chars)");
