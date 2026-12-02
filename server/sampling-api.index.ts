// sampling-api - Sampling Numbers module (2 Dec 2026).
// Auth: Rugs Zone session token (sha256 = deleg_sessions.token_hash) + a row in sampling_roles:
//   sampler (takes numbers, undo within 5 min), photographer (writes the photo folder path),
//   admin (everything, and the only one who changes a series).
// Tables: sampling_series (article, prefix, start_no), sampling_issued (one row per number taken,
// unique per article+seq so two people can never get the same number).
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const ok = (d: unknown) => new Response(JSON.stringify({ ok: true, ...(d as object) }), { headers: CORS });
const fail = (m: string, s = 400) => new Response(JSON.stringify({ ok: false, error: m }), { status: s, headers: CORS });

const BASE = 10, EXTRA_AFTER = 7;
const pad = (n: number) => String(n).padStart(4, "0");
const istDay = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
async function sha256(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }

async function who(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || s.revoked_at || new Date(s.expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,is_deleted").eq("doc_id", s.doc_id).maybeSingle();
  if (!d || d.is_deleted) return null;
  const { data: r } = await sb.from("sampling_roles").select("role").eq("doc_id", d.doc_id).maybeSingle();
  return r ? { doc_id: d.doc_id as string, name: d.name as string, role: r.role as string } : null;
}
const UNDO_SECS = 300;
// numbers shown after N taken today for this article: 10, then +10 once more than 7 are taken, +10 more every further 7
const wanted = (today: number) => BASE + (today > EXTRA_AFTER ? 10 * (1 + Math.floor((today - EXTRA_AFTER - 1) / EXTRA_AFTER)) : 0);
async function todayCounts(day: string) {
  const { data } = await sb.from("sampling_issued").select("article_key").eq("issued_on", day).limit(5000);
  const c: Record<string, number> = {}; (data || []).forEach((r: any) => { c[r.article_key] = (c[r.article_key] || 0) + 1; });
  return c;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({})); const a = b.action;
    const me = await who(b.session_token); if (!me) return fail("Not allowed", 401);
    const day = istDay();

    if (a === "state") {
      const { data } = await sb.from("sampling_series").select("article_key,article_name,prefix,start_no").eq("active", true).order("sort_order");
      const c = await todayCounts(day);
      const since = new Date(Date.now() - UNDO_SECS * 1000).toISOString();
      const { data: rec } = await sb.from("sampling_issued").select("id,article_key,number_text,issued_at,photo_path").eq("issued_by", me.doc_id).gte("issued_at", since).order("issued_at", { ascending: false });
      const recent = (rec || []).filter((r: any) => !r.photo_path).map((r: any) => ({ id: r.id, number: r.number_text, secs_left: Math.max(0, UNDO_SECS - Math.floor((Date.now() - new Date(r.issued_at).getTime()) / 1000)) }));
      return ok({ role: me.role, recent, series: (data || []).map((s: any) => ({ key: s.article_key, name: s.article_name, prefix: s.prefix, start_no: s.start_no, today: c[s.article_key] || 0 })), is_admin: me.role === "admin", me: me.name });
    }
    if (a === "numbers" || a === "issue" || a === "undo") { if (me.role === "photographer") return fail("Not allowed", 403); }
    if (a === "numbers") {
      const key = String(b.article_key || "");
      const { data: s } = await sb.from("sampling_series").select("prefix").eq("article_key", key).eq("active", true).maybeSingle();
      if (!s) return fail("Unknown article");
      const { count } = await sb.from("sampling_issued").select("id", { count: "exact", head: true }).eq("article_key", key).eq("issued_on", day);
      const today = count || 0;
      const { data: n, error } = await sb.rpc("sampling_next", { p_article: key, p_n: wanted(today) });
      if (error) return fail(error.message);
      return ok({ numbers: (n || []).map((r: any) => ({ seq: r.seq, text: s.prefix + pad(r.seq) })), base: BASE, today });
    }
    if (a === "issue") {
      const key = String(b.article_key || ""), seq = Number(b.seq);
      if (!Number.isInteger(seq) || seq < 0) return fail("Bad number");
      const { data: s } = await sb.from("sampling_series").select("prefix,start_no").eq("article_key", key).eq("active", true).maybeSingle();
      if (!s) return fail("Unknown article");
      if (seq < s.start_no) return fail("That number is below the start number.");
      const text = s.prefix + pad(seq);
      const { error } = await sb.from("sampling_issued").insert({ article_key: key, seq, number_text: text, issued_by: me.doc_id, issued_by_name: me.name });
      if (error) return fail(error.code === "23505" ? "Someone just took that number. Pick another." : error.message);
      const { data: row } = await sb.from("sampling_issued").select("id").eq("article_key", key).eq("seq", seq).maybeSingle();
      return ok({ number: text, id: row?.id, secs_left: UNDO_SECS });
    }
    if (a === "undo") {
      const { data: r } = await sb.from("sampling_issued").select("*").eq("id", Number(b.id)).maybeSingle();
      if (!r) return fail("That number is already gone.");
      if (r.issued_by !== me.doc_id && me.role !== "admin") return fail("You can only undo your own number.", 403);
      if (Date.now() - new Date(r.issued_at).getTime() > UNDO_SECS * 1000) return fail("Undo time (5 minutes) is over.");
      if (r.photo_path) return fail("Photography has already added a folder for this number.");
      await sb.from("sampling_undo_log").insert({ article_key: r.article_key, seq: r.seq, number_text: r.number_text, issued_by: r.issued_by, issued_by_name: r.issued_by_name, issued_at: r.issued_at, undone_by: me.doc_id, undone_by_name: me.name });
      const { error } = await sb.from("sampling_issued").delete().eq("id", r.id);
      if (error) return fail(error.message);
      return ok({ number: r.number_text });
    }
    if (a === "photoSave") {
      if (me.role === "sampler") return fail("Not allowed", 403);
      const path = String(b.path || "").trim().slice(0, 500);
      const { error } = await sb.from("sampling_issued").update({ photo_path: path || null, photo_by_name: path ? me.name : null, photo_at: path ? new Date().toISOString() : null }).eq("id", Number(b.id));
      if (error) return fail(error.message);
      return ok({});
    }
    if (a === "history") {
      const days = Math.min(Math.max(Number(b.days) || 14, 1), 400);
      let q = sb.from("sampling_issued").select("id,article_key,number_text,issued_on,issued_at,issued_by_name,photo_path,photo_by_name").gte("issued_on", istDay(new Date(Date.now() - days * 864e5))).order("issued_at", { ascending: false }).limit(1000);
      if (b.article_key) q = q.eq("article_key", String(b.article_key));
      if (b.missing) q = q.is("photo_path", null);
      const { data, error } = await q; if (error) return fail(error.message);
      const { data: ser } = await sb.from("sampling_series").select("article_key,article_name");
      const nm: Record<string, string> = {}; (ser || []).forEach((x: any) => { nm[x.article_key] = x.article_name; });
      return ok({ rows: (data || []).map((r: any) => ({ id: r.id, path: r.photo_path, path_by: r.photo_by_name, day: r.issued_on, time: new Date(new Date(r.issued_at).getTime() + 5.5 * 3600e3).toISOString().slice(11, 16), number: r.number_text, article: nm[r.article_key] || r.article_key, by: r.issued_by_name })) });
    }
    if (a === "report") {
      if (me.role !== "admin") return fail("Only an admin can see the report", 403);
      const days = [7, 30, 90].includes(Number(b.days)) ? Number(b.days) : 30;
      const DAY = 864e5, now = Date.now();
      const from = istDay(new Date(now - (days - 1) * DAY)), prevFrom = istDay(new Date(now - (2 * days - 1) * DAY));
      const { data: rows } = await sb.from("sampling_issued").select("article_key,number_text,issued_on,issued_at,issued_by_name,photo_path,photo_by_name,photo_at").gte("issued_on", from).order("issued_at", { ascending: true }).limit(5000);
      const R = (rows || []) as any[];
      const { count: prevTaken } = await sb.from("sampling_issued").select("id", { count: "exact", head: true }).gte("issued_on", prevFrom).lt("issued_on", from);
      const { count: pendingAll } = await sb.from("sampling_issued").select("id", { count: "exact", head: true }).is("photo_path", null);
      const { data: und } = await sb.from("sampling_undo_log").select("issued_by_name").gte("undone_at", from + "T00:00:00+05:30").limit(2000);
      const { data: ser } = await sb.from("sampling_series").select("article_key,article_name");
      const nm: Record<string, string> = {}; (ser || []).forEach((x: any) => { nm[x.article_key] = x.article_name; });
      const dayList: string[] = []; for (let i = days - 1; i >= 0; i--) dayList.push(istDay(new Date(now - i * DAY)));
      const taken: Record<string, number> = {}, folders: Record<string, number> = {};
      const art: Record<string, { name: string; taken: number; with: number }> = {};
      const smp: Record<string, { name: string; taken: number; undone: number }> = {};
      const pg: Record<string, { name: string; folders: number; hrs: number; n: number; last: string }> = {};
      const hrsAll: number[] = [];
      R.forEach((r) => {
        taken[r.issued_on] = (taken[r.issued_on] || 0) + 1;
        const A = art[r.article_key] || (art[r.article_key] = { name: nm[r.article_key] || r.article_key, taken: 0, with: 0 }); A.taken++;
        const n = r.issued_by_name || "?"; (smp[n] || (smp[n] = { name: n, taken: 0, undone: 0 })).taken++;
        if (r.photo_path) {
          A.with++;
          const fd = istDay(new Date(r.photo_at || r.issued_at)); folders[fd] = (folders[fd] || 0) + 1;
          const h = Math.max(0, (new Date(r.photo_at).getTime() - new Date(r.issued_at).getTime()) / 3600e3); hrsAll.push(h);
          const p = r.photo_by_name || "?"; const P = pg[p] || (pg[p] = { name: p, folders: 0, hrs: 0, n: 0, last: "" });
          P.folders++; P.hrs += h; P.n++; if (r.photo_at > P.last) P.last = r.photo_at;
        }
      });
      (und || []).forEach((u: any) => { const n = u.issued_by_name || "?"; (smp[n] || (smp[n] = { name: n, taken: 0, undone: 0 })).undone++; });
      const pend = R.filter((r) => !r.photo_path);
      const avg = (x: number[]) => x.length ? x.reduce((p, c) => p + c, 0) / x.length : null;
      return ok({
        days, from,
        kpi: { today: taken[dayList[days - 1]] || 0, taken: R.length, prev_taken: prevTaken || 0, with: R.length - pend.length, pending: pend.length, pending_all: pendingAll || 0, avg_hrs: avg(hrsAll), undone: (und || []).length, oldest_pending_hrs: pend.length ? Math.max(0, (now - new Date(pend[0].issued_at).getTime()) / 3600e3) : null },
        daily: dayList.map((d) => ({ d, taken: taken[d] || 0, folders: folders[d] || 0 })),
        articles: Object.values(art).sort((x, y) => y.taken - x.taken),
        samplers: Object.values(smp).sort((x, y) => y.taken - x.taken),
        photographers: Object.values(pg).map((p) => ({ name: p.name, folders: p.folders, avg_hrs: p.n ? p.hrs / p.n : null, last: p.last })).sort((x, y) => y.folders - x.folders),
        backlog: pend.slice(0, 8).map((r) => ({ number: r.number_text, article: nm[r.article_key] || r.article_key, hrs: Math.max(0, (now - new Date(r.issued_at).getTime()) / 3600e3) })),
        truncated: R.length >= 5000,
      });
    }
    if (a === "seriesSave") {
      if (me.role !== "admin") return fail("Only an admin can change the series", 403);
      const name = String(b.article_name || "").trim().slice(0, 60), prefix = String(b.prefix || "").trim().slice(0, 40), start = Number(b.start_no);
      if (!name || !prefix || !Number.isInteger(start) || start < 0) return fail("Fill name, prefix and a start number");
      const { error } = await sb.from("sampling_series").update({ article_name: name, prefix, start_no: start, updated_at: new Date().toISOString() }).eq("article_key", String(b.article_key || ""));
      if (error) return fail(error.message);
      return ok({});
    }
    if (a === "seriesAdd") {
      if (me.role !== "admin") return fail("Only an admin can add an article", 403);
      const key = String(b.article_key || "").trim().toUpperCase(), name = String(b.article_name || "").trim().slice(0, 60), prefix = String(b.prefix || "").trim().slice(0, 40), start = Number(b.start_no);
      if (!/^[A-Z0-9]{2,8}$/.test(key)) return fail("Code must be 2 to 8 letters or digits, e.g. TBL");
      if (!name || !prefix || !Number.isInteger(start) || start < 0) return fail("Fill name, prefix and a start number");
      const { data: mx } = await sb.from("sampling_series").select("sort_order").order("sort_order", { ascending: false }).limit(1);
      const { error } = await sb.from("sampling_series").insert({ article_key: key, article_name: name, prefix, start_no: start, sort_order: ((mx && mx[0]?.sort_order) || 0) + 1 });
      if (error) return fail(error.code === "23505" ? "That code is already used." : error.message);
      return ok({});
    }
    if (a === "fmsList" || a === "fmsShade" || a === "fmsPhoto" || a === "fmsCfg") {
      const { data: cf } = await sb.from("sampling_cfg").select("value").eq("key", "fms_from").maybeSingle();
      const from = (cf?.value || day).slice(0, 10);
      if (a === "fmsCfg") {
        if (me.role !== "admin") return fail("Only an admin can change this", 403);
        const v = String(b.from || "").slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return fail("Pick a date");
        const { error } = await sb.from("sampling_cfg").upsert({ key: "fms_from", value: v, updated_at: new Date().toISOString() });
        return error ? fail(error.message) : ok({ from: v });
      }
      if (a === "fmsShade") {
        if (me.role === "photographer") return fail("Not allowed", 403);
        const ph = b.photo; const url = ph && typeof ph.dataUrl === "string" ? ph.dataUrl : "";
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(url)) return fail("Attach a photo of the shade card");
        if (url.length > 1_800_000) return fail("Photo is too big, try again");
        const { data, error } = await sb.rpc("sampling_fms_shade", { p_io: String(b.io_id || ""), p_sku: String(b.sku_id || ""), p_by: me.name, p_photo: { name: String(ph.name || "shade-card.jpg").slice(0, 80), dataUrl: url } });
        return error ? fail(error.message.replace(/^.*?exception:\s*/i, "")) : ok({ done: data });
      }
      if (a === "fmsPhoto") {
        if (me.role === "sampler") return fail("Not allowed", 403);
        const path = String(b.path || "").trim();
        if (path.length < 4 || path.length > 400 || !/[\\/:]/.test(path)) return fail("Write the full folder path, e.g. \\\\server\\photos\\RUG-0352");
        const { data, error } = await sb.rpc("sampling_fms_photo", { p_io: String(b.io_id || ""), p_sku: String(b.sku_id || ""), p_by: me.name, p_path: path });
        return error ? fail(error.message.replace(/^.*?exception:\s*/i, "")) : ok({ done: data });
      }
      // fmsList: only text, no photos
      const lo = new Date(from + "T00:00:00+05:30").toISOString();
      const { data, error } = await sb.rpc("sampling_fms_rows", { p_from: lo });
      if (error) return fail(error.message);
      const rows = (data || []).map((r: any) => ({ io: r.io_id, sku: r.sku_id, buyer: r.buyer, merchant: r.merchant, handler: r.handler, desc: r.descr, qty: r.qty, done_at: r.handler_done_at, sc: r.sc_status === "Completed", sc_by: r.sc_by, sc_at: r.sc_at, sc_photo: r.has_sc_photo, ph: r.ph_status === "Completed", ph_path: r.ph_path, ph_by: r.ph_by, ph_at: r.ph_at }));
      return ok({ from, rows, truncated: rows.length >= 3000 });
    }
    return fail("Unknown action");
  } catch (e) { return fail(String(e), 500); }
});
