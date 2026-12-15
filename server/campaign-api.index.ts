// campaign-api v1 - Rugs Mail Campaign module (Zoho-Campaigns style): lists, campaigns, throttled Gmail sending, open/click/unsubscribe tracking.
// Sends through Gmail API with the Google service account (same way as bday-mailer), as marketing@rugscreation.com.
// UI calls: session_token (Workspace sign-in), admin or "campaigns" in visible_modules. Cron: action "tick" + deleg_meta cmp_cron_key (every minute).
// Public GET/POST (no login, token only): ?o=<token> open pixel, ?c=<token>&u=<url> click, ?x=<token> unsubscribe.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SELF = Deno.env.get("SUPABASE_URL") + "/functions/v1/campaign-api";
const UNSUB_PAGE = "https://rugs-zone.github.io/Workspace/unsubscribe.html";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const ok = (o: Record<string, unknown> = {}) => J({ ok: true, ...o });
const fail = (m: string, s = 400) => J({ ok: false, error: m }, s);
const EMAIL = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]{2,}$/;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);
const tidy = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
const istDay = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const istDayStartUtc = () => new Date(new Date(istDay() + "T00:00:00Z").getTime() - 5.5 * 3600e3).toISOString();
const MAILBOX_DAILY_MAX = 1500; // Workspace allows about 2000 a day; keep a safety margin
const PER_TICK = 25;

async function sha256(s: string) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function meta(k: string) { const { data } = await sb.from("deleg_meta").select("value").eq("key", k).maybeSingle(); return data ? (data as any).value : null; }
const b64u = (d: Uint8Array | string) => { const u = typeof d === "string" ? new TextEncoder().encode(d) : d; let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const b64wrap = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/(.{76})/g, "$1\r\n");
const encH = (s: string) => /[^\x20-\x7e]/.test(s) ? "=?UTF-8?B?" + btoa(unescape(encodeURIComponent(s))) + "?=" : s;

function saJson(): any { let v = (Deno.env.get("RUGS_SA_JSON") || Deno.env.get("GOOGLE_SA_JSON") || "").trim(); if (!v) return {}; if (!v.startsWith("{")) v = "{" + v; if (!v.endsWith("}")) v += "}"; return JSON.parse(v); }
const tokCache = new Map<string, { t: string; exp: number }>();
async function gToken(sub: string): Promise<string> {
  const c = tokCache.get(sub); if (c && c.exp > Date.now()) return c.t;
  const sa = saJson(); if (!sa.private_key) throw new Error("Google service account is not set");
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, sub, scope: "https://www.googleapis.com/auth/gmail.send", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3000 }));
  const pem = sa.private_key.replace(/-----[A-Z ]+-----/g, "").replace(/\\n/g, "").replace(/\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (x) => x.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim)));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + claim + "." + b64u(sig) }) });
  const j = await r.json();
  if (!j.access_token) throw new Error("Google sign-in for " + sub + " failed: " + (j.error_description || j.error || "unknown"));
  tokCache.set(sub, { t: j.access_token, exp: Date.now() + 2800e3 }); return j.access_token;
}

async function senders(): Promise<string[]> { const v = await meta("cmp_senders"); return Array.isArray(v) && v.length ? v : ["marketing@rugscreation.com"]; }

/* ---------- message building ---------- */
function firstName(n: string) { const w = tidy(n).replace(/^(mr|mrs|ms|dr)\.?\s+/i, "").split(" ")[0] || ""; return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""; }
function merge(tpl: string, r: { name?: string | null; email: string; company?: string | null; country?: string | null }, html: boolean) {
  const vals: Record<string, string> = { name: tidy(r.name), first_name: firstName(r.name || ""), company: tidy(r.company), country: tidy(r.country), email: r.email };
  return tpl.replace(/\{\{\s*([a-z_]+)\s*(?:\|\s*([^}]*?))?\s*\}\}/gi, (_m, k: string, fb?: string) => { const v = vals[k.toLowerCase()]; if (v === undefined) return _m; const out = v || tidy(fb || ""); return html ? esc(out) : out; });
}
function htmlToText(h: string) { return h.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d|tr|li)>/gi, "\n").replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\n{3,}/g, "\n\n").trim(); }
function buildHtml(c: any, r: any, token: string, preview = false) {
  let h = merge(String(c.html || ""), r, true);
  const unsub = `${SELF}?x=${token}`;
  if (!preview) h = h.replace(/href="(https?:\/\/[^"]+)"/gi, (_m, u: string) => (u.startsWith(SELF) ? _m : `href="${SELF}?c=${token}&u=${encodeURIComponent(u.replace(/&amp;/g, "&"))}"`));
  h = h.replace(/\{\{\s*unsubscribe\s*\}\}/gi, unsub);
  const foot = `<div style="max-width:620px;margin:18px auto 0;padding:12px;font:12px/1.5 Arial,sans-serif;color:#8a8f98;text-align:center">You are receiving this because you are a business contact of Rugs Creation.<br><a href="${unsub}" style="color:#8a8f98">Unsubscribe</a></div>`;
  const pre = c.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>` : "";
  const pix = preview ? "" : `<img src="${SELF}?o=${token}" width="1" height="1" alt="" style="display:none">`;
  const hasUnsub = /\{\{\s*unsubscribe\s*\}\}/i.test(String(c.html || ""));
  if (/<body[^>]*>/i.test(h)) return h.replace(/<body([^>]*)>/i, `<body$1>${pre}`).replace(/<\/body>/i, `${hasUnsub ? "" : foot}${pix}</body>`);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f4f5f7">${pre}${h}${hasUnsub ? "" : foot}${pix}</body></html>`;
}
function buildMime(c: any, to: string, subject: string, html: string, token: string) {
  const B = "cm" + crypto.randomUUID().replace(/-/g, ""); const unsub = `${SELF}?x=${token}`;
  const hdr = [`From: ${encH(c.from_name || "Rugs Creation")} <${c.from_email}>`, `To: ${to}`, c.reply_to ? `Reply-To: ${c.reply_to}` : "", `Subject: ${encH(subject)}`, "MIME-Version: 1.0",
    `List-Unsubscribe: <${unsub}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click", `Content-Type: multipart/alternative; boundary="${B}"`].filter(Boolean).join("\r\n");
  const text = htmlToText(html);
  return `${hdr}\r\n\r\n--${B}\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64wrap(text)}\r\n--${B}\r\nContent-Type: text/html; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64wrap(html)}\r\n--${B}--`;
}
async function gmailSend(c: any, to: string, subject: string, html: string, token: string) {
  const tok = await gToken(c.from_email);
  const rs = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: JSON.stringify({ raw: b64u(buildMime(c, to, subject, html, token)) }) });
  const j = await rs.json().catch(() => ({}));
  if (!rs.ok) throw new Error(String(j?.error?.message || "Gmail " + rs.status).slice(0, 200));
}

/* ---------- auth ---------- */
async function who(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || (s as any).revoked_at || new Date((s as any).expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,email,is_admin,visible_modules,is_deleted").eq("doc_id", (s as any).doc_id).maybeSingle();
  if (!d || (d as any).is_deleted) return null;
  const can = (d as any).is_admin === true || JSON.stringify((d as any).visible_modules || "").includes("campaigns");
  return can ? (d as any) : null;
}

/* ---------- sending engine ---------- */
async function sentTodayByMailbox(from: string) {
  const { data } = await sb.from("cmp_campaigns").select("id").eq("from_email", from).limit(500);
  const ids = (data || []).map((x: any) => x.id); if (!ids.length) return 0;
  const { count } = await sb.from("cmp_sends").select("id", { count: "exact", head: true }).in("campaign_id", ids).eq("status", "sent").gte("sent_at", istDayStartUtc());
  return count || 0;
}
async function tick() {
  const nowIso = new Date().toISOString();
  await sb.from("cmp_campaigns").update({ status: "sending", started_at: nowIso }).eq("status", "scheduled").lte("scheduled_at", nowIso);
  await sb.from("cmp_sends").update({ status: "queued" }).eq("status", "claimed").lt("claimed_at", new Date(Date.now() - 5 * 60e3).toISOString());
  const { data: camps } = await sb.from("cmp_campaigns").select("*").eq("status", "sending").order("started_at").limit(5);
  let sent = 0, failed = 0;
  for (const c of camps || []) {
    if (sent >= PER_TICK) break;
    const [{ count: today }, mb] = await Promise.all([
      sb.from("cmp_sends").select("id", { count: "exact", head: true }).eq("campaign_id", c.id).eq("status", "sent").gte("sent_at", istDayStartUtc()),
      sentTodayByMailbox(c.from_email),
    ]);
    const room = Math.min(PER_TICK - sent, (c.daily_cap || 400) - (today || 0), MAILBOX_DAILY_MAX - mb);
    if (room > 0) {
      const { data: q } = await sb.from("cmp_sends").select("id").eq("campaign_id", c.id).eq("status", "queued").order("id").limit(room);
      const ids = (q || []).map((x: any) => x.id);
      if (ids.length) {
        const { data: mine } = await sb.from("cmp_sends").update({ status: "claimed", claimed_at: new Date().toISOString() }).in("id", ids).eq("status", "queued").select("id,email,name,company,country,token");
        const sup = new Set(((await sb.from("cmp_suppress").select("email").in("email", (mine || []).map((m: any) => m.email))).data || []).map((x: any) => x.email));
        for (let i = 0; i < (mine || []).length; i += 5) {
          await Promise.all((mine || []).slice(i, i + 5).map(async (r: any) => {
            if (sup.has(r.email)) { await sb.from("cmp_sends").update({ status: "skipped", error: "unsubscribed" }).eq("id", r.id); return; }
            try {
              await gmailSend(c, r.email, merge(c.subject, r, false), buildHtml(c, r, r.token), r.token);
              await sb.from("cmp_sends").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", r.id); sent++;
            } catch (e) { await sb.from("cmp_sends").update({ status: "failed", error: String((e as Error).message).slice(0, 200) }).eq("id", r.id); failed++; }
          }));
        }
      }
    }
    const { count: left } = await sb.from("cmp_sends").select("id", { count: "exact", head: true }).eq("campaign_id", c.id).in("status", ["queued", "claimed"]);
    if (!left) await sb.from("cmp_campaigns").update({ status: "sent", finished_at: new Date().toISOString() }).eq("id", c.id).eq("status", "sending");
  }
  return { sent, failed, campaigns: (camps || []).length };
}

/* ---------- helpers for UI actions ---------- */
async function stats(campaignIds: string[]) {
  const out: Record<string, any> = {};
  for (const id of campaignIds) {
    const q = (f: (x: any) => any) => f(sb.from("cmp_sends").select("id", { count: "exact", head: true }).eq("campaign_id", id));
    const [t, s, f, k, o, c, qu] = await Promise.all([
      q((x) => x), q((x) => x.eq("status", "sent")), q((x) => x.eq("status", "failed")), q((x) => x.eq("status", "skipped")),
      q((x) => x.gt("open_count", 0)), q((x) => x.gt("click_count", 0)), q((x) => x.in("status", ["queued", "claimed"])),
    ]);
    out[id] = { total: t.count || 0, sent: s.count || 0, failed: f.count || 0, skipped: k.count || 0, opened: o.count || 0, clicked: c.count || 0, queued: qu.count || 0 };
  }
  return out;
}
function cleanRows(rows: any[]) {
  const seen = new Set<string>(); const good: any[] = []; let bad = 0, dup = 0;
  for (const r of rows || []) {
    const email = tidy(r.email).toLowerCase();
    if (!EMAIL.test(email)) { bad++; continue; }
    if (seen.has(email)) { dup++; continue; } seen.add(email);
    good.push({ email, name: tidy(r.name) || null, company: tidy(r.company) || null, country: tidy(r.country) || null });
  }
  return { good, bad, dup };
}
async function addMembers(listId: string, rows: any[]) {
  const { good, bad, dup } = cleanRows(rows);
  let added = 0;
  for (let i = 0; i < good.length; i += 500) {
    const chunk = good.slice(i, i + 500).map((g) => ({ ...g, list_id: listId }));
    const before = await sb.from("cmp_members").select("id", { count: "exact", head: true }).eq("list_id", listId);
    const { error } = await sb.from("cmp_members").upsert(chunk, { onConflict: "list_id,email", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    const after = await sb.from("cmp_members").select("id", { count: "exact", head: true }).eq("list_id", listId);
    added += (after.count || 0) - (before.count || 0);
  }
  return { added, already: good.length - added, invalid: bad, duplicate_in_file: dup };
}
async function audience(listIds: string[]) {
  const map = new Map<string, any>();
  for (const lid of listIds) {
    for (let off = 0; ; off += 1000) {
      const { data } = await sb.from("cmp_members").select("email,name,company,country").eq("list_id", lid).order("id").range(off, off + 999);
      for (const m of data || []) if (!map.has(m.email)) map.set(m.email, m);
      if (!data || data.length < 1000) break;
    }
  }
  return [...map.values()];
}
async function mcRows(f: any) {
  let q: any = sb.from("mc_contacts").select("email,name,company,country,tags,status,buyer_id").not("email", "is", null).limit(6000);
  if (f?.country) q = q.ilike("country", f.country);
  if (f?.tag) q = q.contains("tags", [f.tag]);
  if (f?.status) q = q.eq("status", f.status);
  if (f?.buyers_only) q = q.not("buyer_id", "is", null);
  const { data, error } = await q; if (error) throw new Error(error.message);
  return data || [];
}

const GIF = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (c) => c.charCodeAt(0));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  /* ----- public tracking (token only) ----- */
  const qo = url.searchParams.get("o"), qc = url.searchParams.get("c"), qx = url.searchParams.get("x");
  if (qo) {
    const { data: s } = await sb.from("cmp_sends").select("id,open_count").eq("token", qo).maybeSingle();
    if (s) await sb.from("cmp_sends").update({ open_count: (s as any).open_count + 1, opened_at: new Date().toISOString() }).eq("id", (s as any).id);
    return new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
  }
  if (qc) {
    const u = url.searchParams.get("u") || ""; const okUrl = /^https?:\/\//i.test(u);
    const { data: s } = await sb.from("cmp_sends").select("id,click_count,open_count").eq("token", qc).maybeSingle();
    if (s) await sb.from("cmp_sends").update({ click_count: (s as any).click_count + 1, clicked_at: new Date().toISOString(), ...((s as any).open_count ? {} : { open_count: 1, opened_at: new Date().toISOString() }) }).eq("id", (s as any).id);
    return new Response(null, { status: 302, headers: { Location: okUrl ? u : UNSUB_PAGE + "?s=bad" } });
  }
  if (qx) {
    const { data: s } = await sb.from("cmp_sends").select("email,campaign_id").eq("token", qx).maybeSingle();
    if (s) {
      await sb.from("cmp_suppress").upsert({ email: (s as any).email, reason: "unsubscribed", campaign_id: (s as any).campaign_id }, { onConflict: "email", ignoreDuplicates: true });
      await sb.from("cmp_sends").update({ status: "skipped", error: "unsubscribed" }).eq("email", (s as any).email).in("status", ["queued", "claimed"]);
    }
    if (req.method === "POST") return new Response("ok", { headers: CORS });
    return new Response(null, { status: 302, headers: { Location: UNSUB_PAGE + (s ? "?s=ok" : "?s=bad") } });
  }
  try {
    const b = await req.json().catch(() => ({})); const a = b.action;
    if (a === "tick") { if (b.cron_key !== (await meta("cmp_cron_key"))) return fail("forbidden", 403); return ok(await tick()); }
    const me = await who(b.session_token); if (!me) return fail("Not allowed", 401);
    const by = me.name || me.doc_id;

    if (a === "state") {
      const [{ data: lists }, { data: camps }, sup] = await Promise.all([
        sb.from("cmp_lists").select("id,name,note,created_at").order("created_at", { ascending: false }),
        sb.from("cmp_campaigns").select("id,name,subject,status,scheduled_at,total,list_ids,from_email,daily_cap,created_at,started_at,finished_at,created_by").order("created_at", { ascending: false }).limit(200),
        sb.from("cmp_suppress").select("email", { count: "exact", head: true }),
      ]);
      const counts: Record<string, number> = {};
      for (const l of lists || []) { const r = await sb.from("cmp_members").select("id", { count: "exact", head: true }).eq("list_id", (l as any).id); counts[(l as any).id] = r.count || 0; }
      const st = await stats((camps || []).map((c: any) => c.id));
      return ok({ lists: (lists || []).map((l: any) => ({ ...l, members: counts[l.id] || 0 })), campaigns: (camps || []).map((c: any) => ({ ...c, stats: st[c.id] })), suppressed: sup.count || 0, senders: await senders(), me: { name: me.name, email: me.email }, mailbox_max: MAILBOX_DAILY_MAX });
    }
    if (a === "listSave") {
      const name = tidy(b.name).slice(0, 80); if (!name) return fail("Give the list a name");
      if (b.id) { await sb.from("cmp_lists").update({ name, note: tidy(b.note) || null }).eq("id", b.id); return ok({ id: b.id }); }
      const { data, error } = await sb.from("cmp_lists").insert({ name, note: tidy(b.note) || null, created_by: by }).select("id").single(); if (error) return fail(error.message);
      return ok({ id: (data as any).id });
    }
    if (a === "listDelete") { await sb.from("cmp_lists").delete().eq("id", b.id); return ok(); }
    if (a === "membersImport") {
      if (!b.list_id) return fail("Pick a list");
      return ok(await addMembers(b.list_id, Array.isArray(b.rows) ? b.rows.slice(0, 20000) : []));
    }
    if (a === "membersGet") {
      let q: any = sb.from("cmp_members").select("email,name,company,country", { count: "exact" }).eq("list_id", b.list_id).order("id", { ascending: false }).range(+b.offset || 0, (+b.offset || 0) + 99);
      if (b.q) q = q.or(`email.ilike.%${String(b.q).replace(/[%,()]/g, "")}%,name.ilike.%${String(b.q).replace(/[%,()]/g, "")}%,company.ilike.%${String(b.q).replace(/[%,()]/g, "")}%`);
      const { data, count } = await q; return ok({ rows: data || [], total: count || 0 });
    }
    if (a === "memberDelete") { await sb.from("cmp_members").delete().eq("list_id", b.list_id).eq("email", String(b.email).toLowerCase()); return ok(); }
    if (a === "mcFacets") {
      const rows = await mcRows({}); const c: Record<string, number> = {}, t: Record<string, number> = {}, s: Record<string, number> = {};
      for (const r of rows as any[]) { if (r.country) c[r.country] = (c[r.country] || 0) + 1; if (r.status) s[r.status] = (s[r.status] || 0) + 1; for (const x of r.tags || []) t[x] = (t[x] || 0) + 1; }
      const top = (o: Record<string, number>) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 60).map(([k, n]) => ({ k, n }));
      return ok({ total: rows.length, countries: top(c), tags: top(t), statuses: top(s) });
    }
    if (a === "mcPreview") { const rows = (await mcRows(b.filters)).filter((r: any) => EMAIL.test(tidy(r.email))); return ok({ count: rows.length, sample: rows.slice(0, 5) }); }
    if (a === "mcImport") { if (!b.list_id) return fail("Pick a list"); const rows = await mcRows(b.filters); return ok(await addMembers(b.list_id, rows)); }

    if (a === "campaignSave") {
      const f = b.c || {}; const sendersOk = await senders();
      const from_email = sendersOk.includes(f.from_email) ? f.from_email : sendersOk[0];
      const rec: any = { name: tidy(f.name).slice(0, 120) || "Untitled campaign", subject: tidy(f.subject).slice(0, 200), preheader: tidy(f.preheader).slice(0, 200) || null, from_name: tidy(f.from_name).slice(0, 80) || "Rugs Creation", from_email, reply_to: EMAIL.test(tidy(f.reply_to)) ? tidy(f.reply_to) : null, html: String(f.html || "").slice(0, 400000), list_ids: Array.isArray(f.list_ids) ? f.list_ids : [], daily_cap: Math.max(10, Math.min(MAILBOX_DAILY_MAX, +f.daily_cap || 400)), updated_at: new Date().toISOString() };
      if (f.id) {
        const { data: cur } = await sb.from("cmp_campaigns").select("status").eq("id", f.id).maybeSingle();
        if (!cur) return fail("Campaign not found"); if (!["draft", "paused"].includes((cur as any).status)) return fail("Only a draft or paused campaign can be edited");
        await sb.from("cmp_campaigns").update(rec).eq("id", f.id); return ok({ id: f.id });
      }
      const { data, error } = await sb.from("cmp_campaigns").insert({ ...rec, created_by: by }).select("id").single(); if (error) return fail(error.message);
      return ok({ id: (data as any).id });
    }
    if (a === "campaignGet") { const { data } = await sb.from("cmp_campaigns").select("*").eq("id", b.id).maybeSingle(); return data ? ok({ c: data }) : fail("Campaign not found"); }
    if (a === "campaignDelete") {
      const { data: c } = await sb.from("cmp_campaigns").select("status").eq("id", b.id).maybeSingle();
      if ((c as any)?.status === "sending") return fail("Pause it first"); await sb.from("cmp_campaigns").delete().eq("id", b.id); return ok();
    }
    if (a === "preview") {
      const { data: c } = await sb.from("cmp_campaigns").select("*").eq("id", b.id).maybeSingle(); if (!c) return fail("Campaign not found");
      const sample = { name: "Anna Meyer", email: "anna@example.com", company: "Meyer Home", country: "Germany" };
      return ok({ subject: merge((c as any).subject, sample, false), html: buildHtml(c, sample, "preview", true) });
    }
    if (a === "testSend") {
      const f = b.c || {}; const to = tidy(b.to).toLowerCase(); if (!EMAIL.test(to)) return fail("Type a valid test email");
      const sendersOk = await senders(); const c = { ...f, from_email: sendersOk.includes(f.from_email) ? f.from_email : sendersOk[0], from_name: f.from_name || "Rugs Creation" };
      if (!tidy(c.subject) || !String(c.html || "").trim()) return fail("Add a subject and some content first");
      const r = { name: b.sample_name || by, email: to, company: "Sample Company", country: "India" };
      try { await gmailSend(c, to, "[TEST] " + merge(c.subject, r, false), buildHtml(c, r, "test", true), "test"); } catch (e) { return fail((e as Error).message); }
      return ok({ sent_to: to });
    }
    if (a === "launch") {
      const { data: c } = await sb.from("cmp_campaigns").select("*").eq("id", b.id).maybeSingle(); if (!c) return fail("Campaign not found");
      const cc: any = c; if (!["draft", "paused"].includes(cc.status)) return fail("This campaign was already launched");
      if (!tidy(cc.subject)) return fail("Add a subject"); if (!String(cc.html).trim()) return fail("Add content"); if (!(cc.list_ids || []).length) return fail("Pick at least one list");
      const when = b.when && b.when !== "now" ? new Date(b.when) : null; if (when && (isNaN(+when) || +when < Date.now() - 60e3)) return fail("Pick a time in the future");
      const aud = await audience(cc.list_ids);
      const sup = new Set<string>(); for (let i = 0; i < aud.length; i += 500) { const { data } = await sb.from("cmp_suppress").select("email").in("email", aud.slice(i, i + 500).map((m: any) => m.email)); for (const x of data || []) sup.add((x as any).email); }
      const people = aud.filter((m: any) => !sup.has(m.email)); if (!people.length) return fail("Nobody to send to (empty lists or everyone unsubscribed)");
      for (let i = 0; i < people.length; i += 500) { const { error } = await sb.from("cmp_sends").upsert(people.slice(i, i + 500).map((m: any) => ({ campaign_id: cc.id, email: m.email, name: m.name, company: m.company, country: m.country })), { onConflict: "campaign_id,email", ignoreDuplicates: true }); if (error) return fail(error.message); }
      await sb.from("cmp_campaigns").update({ status: when ? "scheduled" : "sending", scheduled_at: when ? when.toISOString() : new Date().toISOString(), started_at: when ? null : new Date().toISOString(), total: people.length, updated_at: new Date().toISOString() }).eq("id", cc.id);
      return ok({ queued: people.length, skipped_unsubscribed: aud.length - people.length });
    }
    if (a === "pause") { await sb.from("cmp_campaigns").update({ status: "paused" }).eq("id", b.id).in("status", ["sending", "scheduled"]); return ok(); }
    if (a === "resume") { await sb.from("cmp_campaigns").update({ status: "sending", started_at: new Date().toISOString() }).eq("id", b.id).eq("status", "paused"); return ok(); }
    if (a === "report") {
      const st = (await stats([b.id]))[b.id];
      let q: any = sb.from("cmp_sends").select("email,name,company,status,error,sent_at,open_count,click_count", { count: "exact" }).eq("campaign_id", b.id).order("id").range(+b.offset || 0, (+b.offset || 0) + 99);
      if (b.filter === "opened") q = q.gt("open_count", 0); else if (b.filter === "clicked") q = q.gt("click_count", 0); else if (b.filter && b.filter !== "all") q = q.eq("status", b.filter);
      const { data, count } = await q; return ok({ stats: st, rows: data || [], total: count || 0 });
    }
    if (a === "retryFailed") { await sb.from("cmp_sends").update({ status: "queued", error: null }).eq("campaign_id", b.id).eq("status", "failed"); await sb.from("cmp_campaigns").update({ status: "sending" }).eq("id", b.id).eq("status", "sent"); return ok(); }
    if (a === "suppressList") { const { data, count } = await sb.from("cmp_suppress").select("email,reason,at", { count: "exact" }).order("at", { ascending: false }).limit(300); return ok({ rows: data || [], total: count || 0 }); }
    if (a === "suppressAdd") { const e = tidy(b.email).toLowerCase(); if (!EMAIL.test(e)) return fail("Not a valid email"); await sb.from("cmp_suppress").upsert({ email: e, reason: "manual" }, { onConflict: "email" }); return ok(); }
    if (a === "suppressRemove") { await sb.from("cmp_suppress").delete().eq("email", String(b.email).toLowerCase()); return ok(); }
    return fail("Unknown action");
  } catch (e) { console.error("campaign-api", e); return fail(String((e as Error).message || e).slice(0, 200), 500); }
});
