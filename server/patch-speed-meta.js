/* patch-speed-meta.js - 29 Dec 2026, speed item 1.
   The "meta" action (moves, owner, done, read marks) made about 4-5 database calls PER MAIL, one after another
   (490 calls for 120 mails). Now: ONE read for all conversations, ONE for all owners, one for each mailbox's team,
   then the changes are checked in memory in the same order with the same messages, and saved in groups
   (all mails that get the same change = one call). Gmail is still told once per changed mail, in order.
   The old block is replaced as a whole; the rules inside it (R29a owner, team assign, purge/delete/transfer rights) are copied unchanged.
   Run: node server/patch-speed-meta.js   (tested by server/test-speed-meta.mjs) */
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs";
let g = fs.readFileSync(G, "utf8"); const crlf = g.includes("\r\n"); if (crlf) g = g.replace(/\r\n/g, "\n");
if (g.includes("__speed1")) { console.log("already done"); process.exit(0); }
const A = '    case "meta": {\n', B = '    case "send":\n';
const i = g.indexOf(A), j = g.indexOf(B, i);
if (i < 0 || j < 0 || g.split(A).length !== 2) throw new Error("meta block not found exactly once");
const old = g.slice(i, j);
for (const must of ["__r29a_owner", "__purgeright", "__teamassign", "return { ok: true, n: out.length, gmail: gm };"]) if (!old.includes(must)) throw new Error("old block changed, missing: " + must);
const NEW = String.raw`    case "meta": {
      /* __speed1 29 Dec 2026: was 4-5 database calls per mail, one after another. Now the conversations, the owners and the teams are read
         ONCE, every change is checked in memory in the same order with the same messages, and the saves go out in groups. */
      const out = [], gm = [];
      const changes = p.changes || [], CH = 200, nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const tkey = (b, t) => b + "\u0001" + t, okId = (x) => typeof x === "string" && x.length > 0;
      const need = /* @__PURE__ */ new Map(), owners = /* @__PURE__ */ new Set();
      for (const c of changes) {
        if (okId(c.threadId)) (need.get(c.mailbox) || need.set(c.mailbox, /* @__PURE__ */ new Set()).get(c.mailbox)).add(c.threadId);
        const ow0 = c.patch && c.patch.owner_id;
        if (okId(ow0)) owners.add(ow0);
      }
      const trow = /* @__PURE__ */ new Map(), ownerRow = /* @__PURE__ */ new Map(), homes = /* @__PURE__ */ new Map();
      for (const [box, set] of need) {
        const ids = [...set];
        for (let k = 0; k < ids.length; k += CH) {
          const { data: rs } = dbUp(await sb.from("rm_threads").select("gmail_thread_id,dept_id,folder,unread").eq("mailbox", box).in("gmail_thread_id", ids.slice(k, k + CH)));
          for (const r of rs || []) trow.set(tkey(box, r.gmail_thread_id), r);
        }
      }
      if (owners.size) {
        const ids = [...owners];
        for (let k = 0; k < ids.length; k += CH) {
          const { data: us } = await sb.from("rm_users").select("id,name,dept_id,active").in("id", ids.slice(k, k + CH));
          for (const r of us || []) ownerRow.set(r.id, r);
        }
      }
      const homeOf = async (box) => { if (!homes.has(box)) homes.set(box, await deptOfBox(box)); return homes.get(box); };
      const pend = /* @__PURE__ */ new Map(), jobs = [], notes = [];
      let stop = null;
      try {
        for (const c of changes) {
          /* same checks as threadAccess(u, box, thread, "full"), on the rows read above (kept up to date as changes are applied) */
          const row = okId(c.threadId) ? trow.get(tkey(c.mailbox, c.threadId)) : null;
          if (!row) throw new E("Conversation not found", 404);
          const d = await homeOf(c.mailbox);
          const fullOn = (id) => !!id && access(u, id) === "full";
          if (!(fullOn(row.dept_id || d.id) || fullOn(d.id))) throw new E("You don't have access to this conversation", 403);
          const patch = {};
          for (const k of META_COLS) if (k in (c.patch || {})) patch[k] = c.patch[k];
          const needAssign = "owner_id" in patch && patch.owner_id && patch.owner_id !== u.id && !can(u, "assign");   /* __teamassign 7 Dec 2026: a member may assign inside his OWN team (checked below) */
          /* __r29a_owner 27 Nov 2026 (R29a): a conversation can only belong to somebody in the
             team that owns that mailbox. The Owner box stopped offering anyone else, and this
             is the same rule on the server, so a crafted request cannot do it either.
             Clearing the owner is always allowed - that is "back to unassigned". */
          if ("owner_id" in patch && patch.owner_id) {
            const teamId = ("dept_id" in patch && patch.dept_id) ? patch.dept_id : d.id;
            const ow = okId(patch.owner_id) ? ownerRow.get(patch.owner_id) : null;
            if (!ow || ow.active === false) throw new E("That person is not an active user", 400);
            if (needAssign && String(u.dept_id || "") !== String(teamId || "")) throw new E("You can't assign mail to others", 403);
            if (String(ow.dept_id || "") !== String(teamId || "")) {
              const { data: tm } = await sb.from("rm_departments").select("name").eq("id", teamId).maybeSingle();
              throw new E((ow.name || "That person") + " is not in " + ((tm && tm.name) || "that team") + ". Move the conversation to their team first.", 403);
            }
          }
          /* __purgeright 27 Nov 2026: 'purged' is what "Empty Deleted" writes - it needs the same
             right as a delete, or anyone could empty somebody's Deleted folder. */
          if ((patch.folder === "deleted" || patch.folder === "purged") && !can(u, "delete")) throw new E("You can't delete mail", 403);
          if ("topic" in patch && patch.topic_ai === false) patch.topic_checked = true;
          if ("dept_id" in patch && patch.dept_id && !can(u, "transfer")) throw new E("You can't transfer mail", 403);
          if ("dept_id" in patch && patch.dept_id === d.id) patch.dept_id = null;
          if (patch.status === "done") patch.done_at = nowIso;
          else if ("status" in patch) patch.done_at = null;
          const before = ("folder" in patch || "unread" in patch) ? { folder: row.folder, unread: row.unread } : null;
          if (Object.keys(patch).length) {
            const pk = tkey(c.mailbox, c.threadId), w = pend.get(pk);
            if (w) Object.assign(w.patch, patch); else pend.set(pk, { box: c.mailbox, tid: c.threadId, patch: { ...patch } });
            Object.assign(row, patch);
          }
          const job = { c, patch, before, key: Object.keys(patch).length ? tkey(c.mailbox, c.threadId) : null };
          jobs.push(job);
          for (const h of c.log || []) notes.push({ mailbox: c.mailbox, gmail_thread_id: c.threadId, user_id: u.id, kind: h.kind || "note", text: String(h.text || "").slice(0, 500) });
          out.push(d.id);
        }
      } catch (e) { stop = e; }
      /* save: every conversation that got the same change is ONE call; groups go out in the order they first appeared */
      const groups = /* @__PURE__ */ new Map();
      for (const w of pend.values()) {
        const gk = w.box + "\u0001" + JSON.stringify(w.patch);
        (groups.get(gk) || groups.set(gk, { box: w.box, patch: w.patch, tids: [] }).get(gk)).tids.push(w.tid);
      }
      const saved = /* @__PURE__ */ new Set();
      let saveErr = null;
      for (const gr of groups.values()) {
        if (saveErr) break;
        for (let k = 0; k < gr.tids.length && !saveErr; k += CH) {
          const part = gr.tids.slice(k, k + CH);
          const { error: __speed1 } = await sb.from("rm_threads").update({ ...gr.patch, updated_at: nowIso }).eq("mailbox", gr.box).in("gmail_thread_id", part);
          if (__speed1) saveErr = new E("Could not save this change - please try again", 503);
          else for (const t of part) saved.add(tkey(gr.box, t));
        }
      }
      /* Gmail is told, in order, only about changes that were really saved */
      for (const jb of jobs) {
        if (!jb.before || !jb.key || !saved.has(jb.key)) continue;
        const did = await gmailWrite(jb.c.mailbox, jb.c.threadId, jb.patch, jb.before);
        if (did.length) gm.push({ threadId: jb.c.threadId, gmail: did });
      }
      for (let k = 0; k < notes.length; k += CH) await sb.from("rm_activity").insert(notes.slice(k, k + CH));
      if (saveErr) throw saveErr;
      if (stop) throw stop;
      return { ok: true, n: out.length, gmail: gm };
    }
`;
g = g.slice(0, i) + NEW + g.slice(j);
fs.writeFileSync(G, crlf ? g.replace(/\n/g, "\r\n") : g);
console.log("patched meta block (" + old.length + " -> " + NEW.length + " chars)");
