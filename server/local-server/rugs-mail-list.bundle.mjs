// server/sbshim.mjs
import pg from "pg";
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));
pg.types.setTypeParser(1184, (v) => new Date(v).toISOString());
pg.types.setTypeParser(1114, (v) => (/* @__PURE__ */ new Date(v + "Z")).toISOString());
pg.types.setTypeParser(1082, (v) => v);
var pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

// 23 Nov 2026: PostgREST-style upsert support (see patch-shim-upsert.mjs)
var RM_KEYS = { rm_users: ["id"], rm_departments: ["id"], rm_settings: ["key"], rm_mailboxes: ["mailbox"], rm_messages: ["mailbox", "gmail_id"], rm_threads: ["mailbox", "gmail_thread_id"], rm_presence: ["mailbox", "gmail_thread_id", "user_id"], rm_drive_folders: ["mailbox", "key"], rm_sessions: ["token_hash"], rm_login_attempts: ["login"], rm_activity: ["id"], rm_scheduled: ["id"] };
var rmPkCache = /* @__PURE__ */ new Map();
async function rmPkOf(table) {
  if (!rmPkCache.has(table)) {
    const r = await pool.query("select a.attname from pg_index i join pg_attribute a on a.attrelid=i.indrelid and a.attnum = any(i.indkey) where i.indrelid = ('public.' || quote_ident($1))::regclass and i.indisprimary", [table]);
    let cols = r.rows.map((x) => x.attname);
    if (!cols.length && RM_KEYS[table]) { cols = RM_KEYS[table].slice(); console.log(new Date().toISOString(), "shim: " + table + " has no primary key here - using the built-in key (" + cols.join(", ") + ")"); }
    rmPkCache.set(table, cols);
  }
  return rmPkCache.get(table);
}
var rmUqCache = /* @__PURE__ */ new Map();
async function rmHasUnique(table, cols) {
  const k = table + "|" + cols.slice().sort().join(",");
  if (!rmUqCache.has(k)) {
    const r = await pool.query("select array_agg(a.attname::text order by a.attname) as cols from pg_index i join lateral unnest(i.indkey) u(att) on true join pg_attribute a on a.attrelid = i.indrelid and a.attnum = u.att where i.indrelid = ('public.' || quote_ident($1))::regclass and i.indisunique and i.indpred is null group by i.indexrelid", [table]);
    const want = cols.slice().sort().join(",");
    rmUqCache.set(k, r.rows.some((x) => (x.cols || []).join(",") === want));
  }
  return rmUqCache.get(k);
}
// no unique index for these columns: update the row, and insert it only if there was none
async function rmUpsertByHand(self, T, rows, oc) {
  const out = [];
  for (const row of rows) {
    const wp = oc.map((k) => self._val(k, row[k]));
    const where = oc.map((k, i) => q(k) + " = $" + (i + 1)).join(" and ");
    const rest = Object.keys(row).filter((k) => !oc.includes(k));
    let hit = false;
    if (rest.length && !self.uo.ignoreDuplicates) {
      const p = wp.slice();
      const sets = rest.map((k) => { p.push(self._val(k, row[k])); return q(k) + " = $" + p.length; });
      const u = await pool.query("update " + T + " set " + sets.join(", ") + " where " + where + (self.ret ? " returning " + selList(self.cols) : ""), p);
      if (u.rowCount) { hit = true; if (self.ret && u.rows[0]) out.push(u.rows[0]); }
    } else {
      const e = await pool.query("select 1 from " + T + " where " + where + " limit 1", wp);
      if (e.rowCount) hit = true;
    }
    if (hit) continue;
    const ks = Object.keys(row);
    const p = []; const vals = ks.map((k) => { p.push(row[k] === void 0 ? null : self._val(k, row[k])); return "$" + p.length; });
    try {
      const i = await pool.query("insert into " + T + " (" + ks.map(q).join(", ") + ") values (" + vals.join(", ") + ")" + (self.ret ? " returning " + selList(self.cols) : ""), p);
      if (self.ret && i.rows[0]) out.push(i.rows[0]);
    } catch (e) {
      if (e.code !== "23505") throw e;
      if (rest.length && !self.uo.ignoreDuplicates) {
        const p2 = wp.slice();
        const sets = rest.map((k) => { p2.push(self._val(k, row[k])); return q(k) + " = $" + p2.length; });
        const u2 = await pool.query("update " + T + " set " + sets.join(", ") + " where " + where + (self.ret ? " returning " + selList(self.cols) : ""), p2);
        if (self.ret && u2.rows[0]) out.push(u2.rows[0]);
      }
    }
  }
  return self._fin(self.ret ? out : null);
}

var jsonCols = null;
var fnInfo = null;
async function init() {
  if (jsonCols) return;
  const c = await pool.query("select table_name, column_name from information_schema.columns where table_schema='public' and data_type in ('json','jsonb')");
  jsonCols = new Set(c.rows.map((r) => r.table_name + "." + r.column_name));
  const f = await pool.query("select p.proname, p.proretset, t.typtype, t.typname from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_type t on t.oid=p.prorettype where n.nspname='public'");
  fnInfo = new Map(f.rows.map((r) => [r.proname, { retset: r.proretset, composite: r.typtype === "c" || r.typname === "record" }]));
}
var q = (id) => '"' + String(id).replace(/"/g, '""') + '"';
function colExpr(c) {
  const m = String(c).split(/(->>|->)/);
  let out2 = q(m[0].trim());
  for (let i = 1; i < m.length; i += 2) out2 += m[i] + "'" + m[i + 1].trim().replace(/'/g, "''") + "'";
  return out2;
}
function selList(cols) {
  cols = (cols || "*").trim();
  if (cols === "*") return "*";
  return cols.split(",").map((c) => c.trim()).filter(Boolean).map((c) => c === "*" ? "*" : colExpr(c)).join(", ");
}
var QB = class {
  constructor(table) {
    this.t = table;
    this.op = "select";
    this.cols = "*";
    this.f = [];
    this.ord = [];
    this.lim = null;
    this.off = null;
    this.mode = null;
    this.cnt = false;
    this.head = false;
    this.ret = false;
  }
  select(cols = "*", o = {}) {
    if (this.op === "select") {
      this.cols = cols;
      if (o.count) this.cnt = true;
      if (o.head) this.head = true;
    } else {
      this.ret = true;
      this.cols = cols;
    }
    return this;
  }
  insert(v) {
    this.op = "insert";
    this.vals = v;
    return this;
  }
  update(v) {
    this.op = "update";
    this.vals = v;
    return this;
  }
  upsert(v, o = {}) {
    this.op = "upsert";
    this.vals = v;
    this.uo = o;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  _f(c, op, v) {
    this.f.push([c, op, v]);
    return this;
  }
  eq(c, v) {
    return this._f(c, "=", v);
  }
  neq(c, v) {
    return this._f(c, "<>", v);
  }
  gt(c, v) {
    return this._f(c, ">", v);
  }
  gte(c, v) {
    return this._f(c, ">=", v);
  }
  lt(c, v) {
    return this._f(c, "<", v);
  }
  lte(c, v) {
    return this._f(c, "<=", v);
  }
  like(c, v) {
    return this._f(c, "like", v);
  }
  ilike(c, v) {
    return this._f(c, "ilike", v);
  }
  in(c, v) {
    return this._f(c, "in", v);
  }
  is(c, v) {
    return this._f(c, v === null ? "isnull" : "is", v);
  }
  not(c, op, v) {
    return this._f(c, "not " + op, v);
  }
  filter(c, op, v) {
    return this._f(c, op, v);
  }
  match(o) {
    for (const k in o) this.eq(k, o[k]);
    return this;
  }
  order(c, o = {}) {
    this.ord.push(colExpr(c) + (o.ascending === false ? " desc" : " asc") + (o.nullsFirst === true ? " nulls first" : o.nullsFirst === false ? " nulls last" : ""));
    return this;
  }
  limit(n) {
    this.lim = n;
    return this;
  }
  range(a, b) {
    this.off = a;
    this.lim = b - a + 1;
    return this;
  }
  single() {
    this.mode = "single";
    return this;
  }
  maybeSingle() {
    this.mode = "maybe";
    return this;
  }
  then(res, rej) {
    return this._run().then(res, rej);
  }
  _where(params) {
    if (!this.f.length) return "";
    const parts = this.f.map(([c, op, v]) => {
      const e = colExpr(c);
      let neg = false;
      if (op.startsWith("not ")) {
        neg = true;
        op = op.slice(4);
      }
      let s;
      if (op === "isnull" || op === "is" && v === null) s = e + " is null";
      else if (op === "is") {
        s = e + " is " + (v === true ? "true" : v === false ? "false" : "null");
      } else if (op === "in") {
        if (typeof v === "string") v = v.replace(/^\(|\)$/g, "").split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
        params.push(v);
        s = e + "::text = any($" + params.length + "::text[])";
      } else if (op === "eq" || op === "neq" || op === "gt" || op === "gte" || op === "lt" || op === "lte") {
        params.push(v);
        s = e + " " + { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op] + " $" + params.length;
      } else {
        params.push(v);
        s = e + " " + op + " $" + params.length;
      }
      return neg ? "not (" + s + ")" : s;
    });
    return " where " + parts.join(" and ");
  }
  _val(col, v) {
    return v !== null && v !== void 0 && typeof v === "object" && !(v instanceof Date) && jsonCols.has(this.t + "." + col) ? JSON.stringify(v) : v;
  }
  async _run() {
    try {
      await init();
      const T = "public." + q(this.t), params = [];
      let sql, r;
      if (this.op === "select") {
        const w = this._where(params);
        if (this.head) {
          r = await pool.query("select count(*) as c from " + T + w, params);
          return { data: null, error: null, count: r.rows[0].c * 1 };
        }
        sql = "select " + selList(this.cols) + " from " + T + w + (this.ord.length ? " order by " + this.ord.join(", ") : "") + (this.lim != null ? " limit " + this.lim : "") + (this.off ? " offset " + this.off : "");
        r = await pool.query(sql, params);
        return this._fin(r.rows, this.cnt ? r.rowCount : void 0);
      }
      if (this.op === "delete") {
        sql = "delete from " + T + this._where(params) + (this.ret ? " returning " + selList(this.cols) : "");
        r = await pool.query(sql, params);
        return this._fin(this.ret ? r.rows : null);
      }
      if (this.op === "update") {
        const sets = Object.keys(this.vals).map((k) => {
          params.push(this._val(k, this.vals[k]));
          return q(k) + " = $" + params.length;
        });
        sql = "update " + T + " set " + sets.join(", ") + this._where(params) + (this.ret ? " returning " + selList(this.cols) : "");
        r = await pool.query(sql, params);
        return this._fin(this.ret ? r.rows : null);
      }
      const rows = Array.isArray(this.vals) ? this.vals : [this.vals];
      if (!rows.length) return { data: this.ret ? [] : null, error: null };
      const keys = [...new Set(rows.flatMap((x) => Object.keys(x)))];
      const tuples = rows.map((x) => "(" + keys.map((k) => {
        params.push(x[k] === void 0 ? null : this._val(k, x[k]));
        return "$" + params.length;
      }).join(", ") + ")");
      sql = "insert into " + T + " (" + keys.map(q).join(", ") + ") values " + tuples.join(", ");
      if (this.op === "upsert") {
        let oc = (this.uo.onConflict || "").split(",").map((s) => s.trim()).filter(Boolean);
        if (!oc.length) oc = await rmPkOf(this.t);
        if (!oc.length) throw new Error("upsert without onConflict is not supported by the shim");
        if (!(await rmHasUnique(this.t, oc))) return await rmUpsertByHand(this, T, rows, oc);
        const upd = keys.filter((k) => !oc.includes(k));
        sql += " on conflict (" + oc.map(q).join(", ") + ")" + (this.uo.ignoreDuplicates || !upd.length ? " do nothing" : " do update set " + upd.map((k) => q(k) + " = excluded." + q(k)).join(", "));
      }
      if (this.ret) sql += " returning " + selList(this.cols);
      r = await pool.query(sql, params);
      return this._fin(this.ret ? r.rows : null);
    } catch (e) {
      return { data: null, error: { message: e.message, code: e.code, details: e.detail || null } };
    }
  }
  _fin(rows, count) {
    if (rows === null) return { data: null, error: null };
    if (this.mode === "single") {
      if (rows.length !== 1) return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" } };
      return { data: rows[0], error: null };
    }
    if (this.mode === "maybe") {
      if (rows.length > 1) return { data: null, error: { message: "multiple rows returned", code: "PGRST116" } };
      return { data: rows[0] || null, error: null };
    }
    const o = { data: rows, error: null };
    if (count !== void 0) o.count = count;
    return o;
  }
};
var RPC = class {
  constructor(fn, args) {
    this.fn = fn;
    this.args = args || {};
  }
  then(res, rej) {
    return this._run().then(res, rej);
  }
  async _run() {
    try {
      await init();
      const names = Object.keys(this.args), params = names.map((k) => {
        const v = this.args[k];
        return v !== null && typeof v === "object" && !(v instanceof Date) && !Array.isArray(v) ? JSON.stringify(v) : v;
      });
      const call = "public." + q(this.fn) + "(" + names.map((k, i) => q(k) + " => $" + (i + 1)).join(", ") + ")";
      const info = fnInfo.get(this.fn) || { retset: false, composite: false };
      let r;
      if (info.retset || info.composite) {
        r = await pool.query("select * from " + call, params);
        return { data: info.retset ? r.rows : r.rows[0] || null, error: null };
      }
      r = await pool.query("select " + call + " as r", params);
      return { data: r.rows[0] ? r.rows[0].r : null, error: null };
    } catch (e) {
      return { data: null, error: { message: e.message, code: e.code } };
    }
  }
};
var remote = null;
async function getRemote() {
  if (remote !== null) return remote;
  remote = false;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const m = await import("@supabase/supabase-js");
    remote = m.createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  }
  return remote;
}
function remoteQB(table) {
  const calls = [];
  const run = async () => {
    const r = await getRemote();
    if (!r) return { data: null, error: { message: "Workspace (Supabase) is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env" } };
    let b = r.from(table);
    for (const [k, a] of calls) b = b[k](...a);
    return await b;
  };
  const proxy = new Proxy({}, { get: (_, k) => k === "then" ? (res, rej) => run().then(res, rej) : (...a) => {
    calls.push([k, a]);
    return proxy;
  } });
  return proxy;
}
var createClient = () => ({ from: (t) => String(t).startsWith("deleg_") ? remoteQB(t) : new QB(t), rpc: (fn, a) => new RPC(fn, a) });

// server/src-list.ts
var sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
var out = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
var access = (u, deptId) => u.role === "Admin" ? "full" : u.dept_id === deptId ? "full" : (u.access || {})[deptId] || "";
async function tokHash(t) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t || "")));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function historyDays() {
  const { data } = await sb.from("rm_settings").select("value").eq("key", "history_days").maybeSingle();
  const n = Number(data?.value);
  return n >= 7 && n <= 730 ? n : 60;
}
function driveId(url) {
  const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([\w-]{20,})/) || url.match(/docs\.google\.com\/uc\?(?:[^#]*&)?id=([\w-]{20,})/);
  return m ? m[1] : "";
}
async function grab(url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8e3);
  try {
    const r = await fetch(url, { redirect: "follow", signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (RugsEmail image fetcher)", "Accept": "image/*,*/*;q=0.5" } });
    if (!r.ok) return null;
    const type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (!/^image\//i.test(type)) return null;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 3 * 1024 * 1024) return null;
    let s = "";
    for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
    return `data:${type};base64,${btoa(s)}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
// __rzfind:start
/* 24 Nov 2026: search the whole database, not only what the browser has loaded.
   See server/patch-server-search.js for why, and for the measured speeds. */
var RZ_TRGM = null;                                     // is the mail-text index there?
async function rzTextIndex() {
  if (RZ_TRGM === null) {
    try {
      const r = await pool.query("select count(*)::int n from pg_indexes where schemaname='public' and tablename='rm_messages' and indexname='rm_msg_body_trgm'");
      RZ_TRGM = r.rows[0].n > 0;
    } catch { RZ_TRGM = false; }
  }
  return RZ_TRGM;
}
var RZ_FIND_BUSY = 0;                                   // at most two heavy searches at once
const RZ_T_COLS = "th.mailbox, th.gmail_thread_id, th.subject, left(th.snippet,160) snippet, th.counterpart_email, th.counterpart_name, th.msg_count, th.last_msg_at, th.has_in, th.has_out, th.unread, th.owner_id, th.status, th.promise, th.due_at, th.topic, th.topic_ai, th.topic_conf, th.topic_checked, th.flagged, th.folder, th.prev_folder, th.updated_at, th.dept_id, th.done_at, th.first_reply_at, th.pinned, th.snooze_until, th.remind_at, th.cats, th.to_addrs, th.for_owner";
/* the same message and history shape rm_list_box returns, so the app merges it unchanged */
const RZ_PACK = `select jsonb_build_object(
   'threads', coalesce((select jsonb_agg(to_jsonb(t)) from t), '[]'::jsonb),
   'messages', coalesce((select jsonb_agg(jsonb_build_object(
       'mailbox', m.mailbox, 'gmail_id', m.gmail_id, 'gmail_thread_id', m.gmail_thread_id, 'direction', m.direction,
       'from_email', m.from_email, 'from_name', left(m.from_name, 80), 'to_text', left(m.to_text, 200), 'cc_text', left(m.cc_text, 200),
       'body_text', left(m.body_text, 300), 'sent_at', m.sent_at, 'sent_by', m.sent_by, 'rfc_message_id', m.rfc_message_id,
       'attachments', case when m.has_attachments then coalesce((select jsonb_agg(jsonb_build_object('name', a->>'name', 'mime', a->>'mime', 'size', (a->>'size')::bigint))
                                from (select a from jsonb_array_elements(case when jsonb_typeof(m.attachments) = 'array' then m.attachments else '[]'::jsonb end) a
                                      where not (coalesce(a->>'mime','') like 'image/%' and coalesce((a->>'size')::bigint,0) < 40000) limit 200) z), '[]'::jsonb) else '[]'::jsonb end,
       'drive_status', m.drive_status,
       'drive_files', case when m.drive_status = 'done' then (select jsonb_agg(jsonb_build_object('name', f->>'name', 'size', f->'size', 'link', f->>'link', 'big', f->'big'))
                                from jsonb_array_elements(case when jsonb_typeof(m.drive_files) = 'array' then m.drive_files else '[]'::jsonb end) f) end) order by m.sent_at)
     from rm_messages m join t on t.mailbox = m.mailbox and t.gmail_thread_id = m.gmail_thread_id), '[]'::jsonb),
   'activity', coalesce((select jsonb_agg(jsonb_build_object('mailbox', a.mailbox, 'gmail_thread_id', a.gmail_thread_id, 'user_id', a.user_id, 'kind', a.kind, 'text', left(a.text, 600), 'at', a.at) order by a.at)
     from rm_activity a join t on t.mailbox = a.mailbox and t.gmail_thread_id = a.gmail_thread_id), '[]'::jsonb)
 ) as j`;
/* 27 Nov 2026: the words are only half of a search now - from:, to:, subject:,
   has:attachment, before: and after: are sent as `f` and filtered HERE, not in the browser,
   so a filter can reach mail the browser has never loaded. And every 400-row subquery now
   has an ORDER BY: without one, Postgres was free to hand back ANY 400 matching rows, so a
   mail could be missing from the answer for no reason the person could see. */
const RZ_SUB = 1200;                                    // candidates per subquery (was 400)
async function rzFind(boxes, words, limit, deep, ids, f, offset, mine) {
  const vals = [boxes];
  f = f && typeof f === "object" ? f : {};
  const like = (s) => "%" + String(s).toLowerCase().replace(/[\\%_]/g, (c) => "\\" + c) + "%";
  const P = (v) => { vals.push(v); return "$" + vals.length; };
  let keys;
  /* __find15 23 Dec 2026: "in:" means the shared folder (any capitals) OR mails in my own folder, in every branch */
  const pIn = f.in && P(String(f.in).toLowerCase()), pMine = f.in && P(mine || []);
  const inF = (a) => "(exists (select 1 from rm_threads tf where tf.mailbox = " + a + ".mailbox and tf.gmail_thread_id = " + a + ".gmail_thread_id and lower(tf.folder) = " + pIn + ")" +
    " or exists (select 1 from rm_messages mf where mf.mailbox = " + a + ".mailbox and mf.gmail_thread_id = " + a + ".gmail_thread_id and mf.gmail_id = any(" + pMine + "::text[])))";
  if (ids && ids.length) {
    vals.push(ids.map((k) => String(k).split("|")[0]), ids.map((k) => String(k).split("|").slice(1).join("|")));
    keys = "select z.mailbox, z.gmail_thread_id from unnest($" + (vals.length - 1) + "::text[], $" + vals.length + "::text[]) as z(mailbox, gmail_thread_id) where z.mailbox = any($1)";
  } else {
    const pat = words.map((w) => "%" + String(w).replace(/[\\%_]/g, (c) => "\\" + c) + "%");
    const TH = "(coalesce(th2.subject,'') || ' ' || coalesce(th2.snippet,'') || ' ' || coalesce(th2.counterpart_name,'') || ' ' || coalesce(th2.counterpart_email,''))";
    const MH = "(coalesce(m2.subject,'') || ' ' || coalesce(m2.snippet,'') || ' ' || coalesce(m2.from_name,'') || ' ' || coalesce(m2.from_email,'') || ' ' || coalesce(m2.to_text,'') || ' ' || coalesce(m2.cc_text,''))";
    const thC = ["th2.mailbox = any($1)"], mC = ["m2.mailbox = any($1)"];
    if (pat.length) { const p0 = P(pat); thC.push(TH + " ilike all(" + p0 + "::text[])"); mC.push(MH + " ilike all(" + p0 + "::text[])"); }
    if (f.from) { const p = P(like(f.from));
      thC.push("(coalesce(th2.counterpart_name,'') || ' ' || coalesce(th2.counterpart_email,'')) ilike " + p);
      mC.push("(coalesce(m2.from_name,'') || ' ' || coalesce(m2.from_email,'')) ilike " + p); }
    if (f.to) { const p = P(like(f.to));
      thC.push("coalesce(th2.to_addrs::text,'') ilike " + p);
      mC.push("(coalesce(m2.to_text,'') || ' ' || coalesce(m2.cc_text,'')) ilike " + p); }
    if (f.subject) { const p = P(like(f.subject));
      thC.push("coalesce(th2.subject,'') ilike " + p); mC.push("coalesce(m2.subject,'') ilike " + p); }
    if (f.att) {
      thC.push("exists (select 1 from rm_messages ma where ma.mailbox = th2.mailbox and ma.gmail_thread_id = th2.gmail_thread_id and ma.has_attachments)");
      mC.push("m2.has_attachments"); }
    if (f.after)  { const p = P(new Date(f.after).toISOString());  thC.push("th2.last_msg_at >= " + p); mC.push("m2.sent_at >= " + p); }
    if (f.before) { const p = P(new Date(f.before).toISOString()); thC.push("th2.last_msg_at < "  + p); mC.push("m2.sent_at < "  + p); }
    if (f.in) { thC.push(inF("th2")); mC.push(inF("m2")); }
    keys =
      "(select th2.mailbox, th2.gmail_thread_id from rm_threads th2 where " + thC.join(" and ") +
        " order by th2.last_msg_at desc nulls last limit " + RZ_SUB + ")" +
      " union (select m2.mailbox, m2.gmail_thread_id from rm_messages m2 where " + mC.join(" and ") +
        " group by m2.mailbox, m2.gmail_thread_id order by max(m2.sent_at) desc nulls last limit " + RZ_SUB + ")";
    if (deep && pat.length) {
      /* one condition per word, so the trigram index can be used for each of them */
      const c3 = ["m3.mailbox = any($1)"].concat(pat.map((x) => "m3.body_text ilike " + P(x)));
      if (f.in) c3.push(inF("m3"));
      /* __find16: the same from:/to:/subject: filters as the other branches */
      if (f.from) c3.push("(coalesce(m3.from_name,'') || ' ' || coalesce(m3.from_email,'')) ilike " + P(like(f.from)));
      if (f.to) c3.push("(coalesce(m3.to_text,'') || ' ' || coalesce(m3.cc_text,'')) ilike " + P(like(f.to)));
      if (f.subject) c3.push("coalesce(m3.subject,'') ilike " + P(like(f.subject)));
      if (f.att) c3.push("m3.has_attachments");
      if (f.after)  c3.push("m3.sent_at >= " + P(new Date(f.after).toISOString()));
      if (f.before) c3.push("m3.sent_at < "  + P(new Date(f.before).toISOString()));
      keys += " union (select m3.mailbox, m3.gmail_thread_id from rm_messages m3 where " + c3.join(" and ") +
        " group by m3.mailbox, m3.gmail_thread_id order by max(m3.sent_at) desc nulls last limit " + RZ_SUB + ")";
    }
  }
  /* ask for one more than we need, so the app knows whether a "Show more" is worth drawing */
  const lim = Math.min(Math.max(Number(limit) || 500, 1), 500);
  /* __speed9 (Codex #142): past the 5,000 cap there is nothing more; before, every page after it repeated page 5,000 with more = true */
  if (Number(offset) > 5000) return { threads: [], messages: [], activity: [], more: false, offset: Number(offset), limit: lim, capped: true };
  const off = Math.min(Math.max(Number(offset) || 0, 0), 5000);
  const pLim = P(lim + 1), pOff = P(off);
  const sql = "with k as (" + keys + "), t as materialized (select " + RZ_T_COLS +
    " from rm_threads th join k on k.mailbox = th.mailbox and k.gmail_thread_id = th.gmail_thread_id" +
    (f.in ? " where " + inF("th") : "") +
    " order by th.last_msg_at desc nulls last limit " + pLim + " offset " + pOff + ") " + RZ_PACK;
  const c = await pool.connect();
  try {
    await c.query("set statement_timeout = '30s'");
    const r = await c.query(sql, vals);
    const j = r.rows[0].j || {};
    const all = j.threads || [];
    const more = all.length > lim;
    if (more) {                                           // drop the probe row and its rows
      const keep = new Set(all.slice(0, lim).map((t) => t.mailbox + "|" + t.gmail_thread_id));
      j.threads = all.slice(0, lim);
      j.messages = (j.messages || []).filter((x) => keep.has(x.mailbox + "|" + x.gmail_thread_id));
      j.activity = (j.activity || []).filter((x) => keep.has(x.mailbox + "|" + x.gmail_thread_id));
    }
    j.more = more; j.offset = off; j.limit = lim;
    return j;
  } finally { c.release(); }
}
// __rzfind:end
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const p = await req.json().catch(() => ({}));
    if (!p.token) return out({ error: "Please sign in" }, 401);
    const { data: s } = await sb.from("rm_sessions").select("user_id,expires_at,switched_by").eq("token_hash", await tokHash(p.token)).maybeSingle();
    if (!s || new Date(s.expires_at) < /* @__PURE__ */ new Date()) return out({ error: "Your session ended. Please sign in again." }, 401);
    const { data: u } = await sb.from("rm_users").select("id,role,dept_id,access,active,prefs").eq("id", s.user_id).maybeSingle();
    if (!u || !u.active) return out({ error: "This user is deactivated. Ask the admin." }, 403);
    if (p.action === "img") {
      let url = String(p.url || "").trim();
      if (!/^https?:\/\//i.test(url)) return out({ error: "Not a web picture" }, 400);
      const host = new URL(url).hostname;
      if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || host.endsWith(".internal") || host.endsWith(".supabase.co")) return out({ error: "Blocked address" }, 400);
      const id = driveId(url);
      const tries = id ? [`https://lh3.googleusercontent.com/d/${id}=w800`, `https://drive.google.com/uc?export=view&id=${id}`, `https://drive.google.com/thumbnail?id=${id}&sz=w800`] : [url.replace(/^http:\/\//i, "https://"), url];
      for (const t of [...new Set(tries)]) {
        const d = await grab(t);
        if (d) return out({ data: d });
      }
      return out({ error: "Picture not reachable \u2014 it may be private (shared only inside the sender's company)" }, 404);
    }
    const { data: all } = await sb.from("rm_departments").select("id,mailbox");
    const homeOf = new Map((all || []).map((d) => [d.mailbox, d.id]));
    // __rzreport:start
    /* 24 Nov 2026: "Report a problem" - see server/patch-server-report.js */
    if (p.action === "report") {
      const note = String(p.note || "").trim().slice(0, 1000);   /* __fbshot 7 Dec 2026: feedback + screenshot */
      const shot = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(String(p.shot || "")) && String(p.shot).length < 700000 ? String(p.shot) : null;
      if (!globalThis.__rzShotCol) { try { await pool.query("alter table public.rm_reports add column if not exists shot text"); globalThis.__rzShotCol = true; } catch (e) {} }
      if (note.length < 3) return out({ error: "Please write one line about the problem" }, 400);
      try {
        const mine = await pool.query("select count(*)::int n from public.rm_reports where user_id = $1 and at > now() - interval '1 day'", [u.id]);
        if (mine.rows[0].n >= 20) return out({ error: "You have already sent 20 reports today - the admin has them" }, 429);
        const r = await pool.query(
          "insert into public.rm_reports (user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by, shot) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id",
          [u.id, String(p.box || "").toLowerCase().slice(0, 120) || null, String(p.thread || "").slice(0, 60) || null, note,
           String(p.page || "").slice(0, 120), String(p.build || "").slice(0, 40), String(p.agent || "").slice(0, 200), s.switched_by || null, shot]);
        return out({ ok: true, id: r.rows[0].id });
      } catch (e) {
        if (/rm_reports/.test(String(e.message))) return out({ error: "The problem list is not set up on the server yet - tell the admin" }, 500);
        return out({ error: "Could not save it: " + e.message }, 500);
      }
    }
    if (p.action === "reports" || p.action === "reportDone") {
      if (u.role !== "Admin") return out({ error: "Only an admin can see the problem reports" }, 403);
      try {
        if (p.action === "reportDone") {
          await pool.query("update public.rm_reports set done_at = now(), done_by = $2 where id = $1", [Number(p.id) || 0, u.id]);
          return out({ ok: true });
        }
        const r = await pool.query("select id, user_id, mailbox, gmail_thread_id, note, page, build, agent, switched_by, at, done_at, done_by, (shot is not null) has_shot from public.rm_reports order by (done_at is null) desc, at desc limit $1", [Math.min(Number(p.limit) || 200, 500)]);
        return out({ reports: r.rows });
      } catch (e) {
        if (/rm_reports/.test(String(e.message))) return out({ reports: [] });
        return out({ error: "Could not read the problem reports: " + e.message }, 500);
      }
    }
    if (p.action === "reportShot") {
      if (u.role !== "Admin") return out({ error: "Only an admin can see the screenshots" }, 403);
      try { const r = await pool.query("select shot from public.rm_reports where id = $1", [Number(p.id) || 0]); return out({ shot: (r.rows[0] && r.rows[0].shot) || null }); } catch (e) { return out({ error: "Could not read it: " + e.message }, 500); }
    }
    // __rzreport:end
    // __intmail:start  7 Dec 2026 - INTERNAL mail between Rugs Email users. Stored only in rm_internal; never sent to Gmail.
    if (p.action === "imSend" || p.action === "imList" || p.action === "imRead") {
      try {
        if (!globalThis.__rzIm) {
          await pool.query("create table if not exists public.rm_internal (id bigserial primary key, thread_id bigint, from_id text not null, to_ids text[] not null, subject text, body text not null, at timestamptz not null default now())");
          await pool.query("create table if not exists public.rm_internal_read (msg_id bigint not null, user_id text not null, primary key (msg_id, user_id))");
          await pool.query("create index if not exists rm_internal_thread on public.rm_internal (thread_id)");
          globalThis.__rzIm = true;
        }
        const me = String(u.id);
        if (p.action === "imList") {
          const r = await pool.query("select m.id, m.thread_id, m.from_id, m.to_ids, m.subject, m.body, m.at, (r.msg_id is not null or m.from_id = $1) as seen from public.rm_internal m left join public.rm_internal_read r on r.msg_id = m.id and r.user_id = $1 where m.from_id = $1 or $1 = any(m.to_ids) order by m.at desc limit 600", [me]);
          return out({ mails: r.rows });
        }
        if (p.action === "imRead") {
          const ids = (Array.isArray(p.ids) ? p.ids : []).map(Number).filter((n) => n > 0).slice(0, 200);
          if (ids.length) await pool.query("insert into public.rm_internal_read (msg_id, user_id) select x, $2 from unnest($1::bigint[]) x on conflict do nothing", [ids, me]);
          return out({ ok: true });
        }
        const body = String(p.body || "").trim();
        if (body.length > 200000) return out({ error: "This mail is too long (over 200,000 characters) - send part of it as a file" }, 400); /* __im41: never cut */
        if (body.length < 1) return out({ error: "Write something first" }, 400);
        let to = (Array.isArray(p.to) ? p.to : []).map(String);
        let tid = Number(p.threadId) || null, subject = String(p.subject || "").trim().slice(0, 200);
        if (tid) {
          const th = await pool.query("select from_id, to_ids, subject from public.rm_internal where thread_id = $1", [tid]);
          if (!th.rows.length) return out({ error: "That conversation was not found" }, 404);
          const part = new Set(); th.rows.forEach((x) => { part.add(x.from_id); (x.to_ids || []).forEach((y) => part.add(y)); });
          if (!part.has(me)) return out({ error: "You are not part of this conversation" }, 403);
          to = [...part].filter((x) => x !== me); subject = th.rows[0].subject || subject;
        }
        to = [...new Set(to)].filter((x) => x !== me);
        if (to.length > 40) return out({ error: "40 people is the most in one internal mail. Choose fewer, or send it twice." }, 400);
        if (!to.length) return out({ error: "Choose who it is for" }, 400);
        const ok = await pool.query("select id::text id from public.rm_users where id::text = any($1) and active is not false", [to]);
        if (ok.rows.length !== to.length) return out({ error: "One of those people is not an active user" }, 400);
        const ins = await pool.query("insert into public.rm_internal (thread_id, from_id, to_ids, subject, body) values ($1,$2,$3,$4,$5) returning id", [tid, me, to, subject || "(no subject)", body]);
        const id = ins.rows[0].id;
        if (!tid) await pool.query("update public.rm_internal set thread_id = id where id = $1", [id]);
        return out({ ok: true, id, threadId: tid || id });
      } catch (e) { return out({ error: "Internal mail: " + e.message }, 500); }
    }
    // __intmail:end
    /* __mysent:start  28 Nov 2026 - rule R36: YOUR OWN sent mail, wherever it landed.
       Read only, and deliberately narrow: only messages FROM this person's own login or alias,
       only out of mailboxes this person may NOT open, and only the ones with no copy in a
       mailbox he CAN open. Nothing else from those mailboxes is read or returned. */
    if (p.action === "mysent") {
      const { data: me36 } = await sb.from("rm_users").select("login,perm").eq("id", u.id).maybeSingle();
      const mine36 = [String((me36 && me36.login) || "").toLowerCase()]
        .concat(String(((me36 && me36.perm) || {}).aliases || "").toLowerCase().split(/[^a-z0-9@._+-]+/))
        .map((x) => x.trim()).filter((x) => x.includes("@"));
      const shut36 = (all || []).filter((d) => !access(u, d.id)).map((d) => d.mailbox);
      const open36 = (all || []).filter((d) => access(u, d.id)).map((d) => d.mailbox);
      if (!mine36.length || !shut36.length) return out({ mails: [], closed: shut36, addresses: mine36.length, now: Date.now() });
      const lim36 = Math.min(Math.max(Number(p.limit) || 300, 1), 400);
      const days36 = Math.min(Math.max(Number(p.days) || 400, 1), 2000);
      const c36 = await pool.connect();
      try {
        await c36.query("set statement_timeout = '25s'");
        const r36 = await c36.query(
          `with mine as (
             select m.mailbox, m.gmail_id, m.gmail_thread_id, coalesce(m.subject,'') subject,
                    coalesce(m.to_text,'') to_text, coalesce(m.cc_text,'') cc_text, m.sent_at,
                    coalesce(m.has_attachments,false) has_attachments,
                    left(coalesce(m.body_text,''), 4000) body
               from public.rm_messages m
              where m.mailbox = any($1::text[])
                and lower(coalesce(m.from_email,'')) = any($2::text[])
                and m.sent_at > now() - ($4::int || ' days')::interval)
           select distinct on (x.sent_at, x.subject) x.*
             from mine x
            where not exists (select 1 from public.rm_messages o
                               where o.mailbox = any($5::text[])
                                 and lower(coalesce(o.from_email,'')) = any($2::text[])
                                 and o.sent_at = x.sent_at
                                 and coalesce(o.subject,'') = x.subject)
            order by x.sent_at desc, x.subject, x.mailbox
            limit $3`, [shut36, mine36, lim36, days36, open36]);
        return out({ mails: r36.rows, closed: shut36, days: days36, now: Date.now() });
      } catch (e) {
        return out({ error: "Could not look in the other mailboxes: " + String(e.message || e).slice(0, 160) }, 500);
      } finally { c36.release(); }
    }
    /* __mysent:end */
    if (p.action === "find") {
      const ds2 = (all || []).filter((d) => access(u, d.id));
      const boxes2 = ds2.map((d) => d.mailbox);
      if (!boxes2.length) return out({ threads: [], messages: [], activity: [], text: false });
      const ids = Array.isArray(p.ids) ? p.ids.filter((x) => typeof x === "string").slice(0, 400) : null;
      const words = String(p.q || "").toLowerCase().replace(/[a-z]+:("[^"]*"|\S+)/g, " ").replace(/["']/g, " ").split(/\s+/).filter((w) => w.length >= 2).slice(0, 4);
      /* 27 Nov 2026: the chips can search on a filter alone (from:, to:, subject:,
         has:attachment, before:, after:, in:) with no words at all. */
      const f = p.f && typeof p.f === "object" ? p.f : {};
      const anyF = !!(f.from || f.to || f.subject || f.att || f.before || f.after || f.in);
      if (!ids && !words.length && !anyF) return out({ error: "Type at least 3 letters, or use a filter chip" }, 400);
      const deep = !ids && words.length > 0 && await rzTextIndex();
      if (deep) {
        if (RZ_FIND_BUSY >= 2) return out({ error: "The search is busy for a moment - try again" }, 429);
        RZ_FIND_BUSY++;
      }
      const t0 = Date.now();
      try {
        const mine = f.in ? Object.entries((u.prefs && u.prefs.pfold) || {}).filter(([k, v]) => !k.includes("@") && String(v).toLowerCase() === String(f.in).toLowerCase()).map(([k]) => k) : [];
        const j = await rzFind(boxes2, words, p.limit, deep, ids, f, p.offset, mine);
        const seen2 = new Set((j.threads || []).map((t) => t.mailbox + "|" + t.gmail_thread_id));
        const k2 = (x) => x.mailbox + "|" + x.gmail_thread_id;
        return out({
          threads: j.threads || [], messages: (j.messages || []).filter((x) => seen2.has(k2(x))),
          activity: (j.activity || []).filter((x) => seen2.has(k2(x))),
          text: !!deep, words, more: !!j.more, offset: j.offset || 0, limit: j.limit || 0,
          ms: Date.now() - t0, now: Date.now(), history_days: await historyDays()
        });
      } catch (e) {
        return out({ error: /timeout|canceling/i.test(String(e.message)) ? "The search took too long - try a longer or more exact word" : "Search failed: " + e.message }, 500);
      } finally { if (deep) RZ_FIND_BUSY--; }
    }
    if (p.action === "more") {
      const box = String(p.box || "").toLowerCase();
      const dep = (all || []).find((d) => String(d.mailbox).toLowerCase() === box);
      if (!dep || !access(u, dep.id)) return out({ error: "No access to this mailbox" }, 403);
      const before = new Date(Number(p.before) || Date.now()).toISOString();
      const days = await historyDays();
      const after = new Date(Date.now() - days * 864e5).toISOString();
      const { data: data2, error: error2 } = await sb.rpc("rm_list_box", { p_box: dep.mailbox, p_before: before, p_after: after, p_limit: Math.min(Number(p.limit) || 400, 800) });
      if (error2) return out({ error: "Could not load mail: " + error2.message }, 500);
      return out({ threads: data2?.threads || [], messages: data2?.messages || [], activity: data2?.activity || [], mailboxes: [], now: Date.now(), history_days: days });
    }
    const ds = (all || []).filter((d) => access(u, d.id));
    const boxes = ds.map((d) => d.mailbox), ids = ds.map((d) => d.id);
    const asked = Date.now();   /* __asked13 */
    const since = p.since ? new Date(Number(p.since) - 5e3).toISOString() : null;
    const { data, error } = await sb.rpc("rm_list", { p_boxes: boxes, p_depts: ids, p_since: since, p_limit: Math.min(Number(p.limit) || 1e3, 2e3) });
    if (error) return out({ error: "Could not load mail: " + error.message }, 500);
    const seen = /* @__PURE__ */ new Set();
    const threads = (data?.threads || []).filter((t) => {
      if (!access(u, t.dept_id || homeOf.get(t.mailbox))) return false;
      seen.add(t.mailbox + "|" + t.gmail_thread_id);
      return true;
    });
    const k = (x) => x.mailbox + "|" + x.gmail_thread_id;
    const { data: mb } = await sb.from("rm_mailboxes").select("mailbox,status,last_sync,note").in("mailbox", boxes);
    return out({ threads, messages: (data?.messages || []).filter((x) => seen.has(k(x))), activity: (data?.activity || []).filter((x) => seen.has(k(x))), mailboxes: mb || [], now: asked, history_days: await historyDays() });
  } catch (e) {
    return out({ error: e.message || "Something went wrong" }, 500);
  }
});
