import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const ok = (d: unknown) => new Response(JSON.stringify({ ok: true, ...(d as object) }), { headers: CORS });
const fail = (m: string, s = 400) => new Response(JSON.stringify({ ok: false, error: m }), { status: s, headers: CORS });

const istDate = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (ymd: string, n: number) => new Date(Date.parse(ymd + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
async function sha256(s: string) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
async function meta(key: string) { const { data } = await sb.from("deleg_meta").select("value").eq("key", key).maybeSingle(); return data?.value; }
async function setMeta(key: string, value: unknown) { await sb.from("deleg_meta").upsert({ key, value, updated_at: new Date().toISOString() }); }

// ---- Rate sources (free, no key) ----
async function getJson(url: string) { const r = await fetch(url, { headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(url + " -> " + r.status); return r.json(); }
async function fetchLatest(): Promise<{ date: string; rate: number; source: string }> {
  try {
    const j = await getJson("https://open.er-api.com/v6/latest/USD");
    const rate = Number(j?.rates?.INR); const ts = Number(j?.time_last_update_unix);
    if (j?.result === "success" && rate > 0) return { date: istDate(new Date(ts * 1000)), rate, source: "open.er-api.com" };
  } catch (_e) { /* fall through */ }
  const j = await getJson("https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR");
  return { date: j.date, rate: Number(j.rates.INR), source: "frankfurter.dev (ECB)" };
}
async function backfill(days: number) {
  const from = addDays(istDate(), -days);
  const j = await getJson(`https://api.frankfurter.dev/v1/${from}..?base=USD&symbols=INR`);
  const rows = Object.entries(j.rates || {}).map(([d, v]) => ({ rate_date: d, rate: Number((v as any).INR), source: "frankfurter.dev (ECB)" }));
  if (rows.length) await sb.from("fx_rates").upsert(rows, { onConflict: "rate_date", ignoreDuplicates: true });
  return rows.length;
}
async function refresh() {
  const out: any = {};
  const { count } = await sb.from("fx_rates").select("rate_date", { count: "exact", head: true });
  if ((count || 0) < 25) { try { out.backfilled = await backfill(60); } catch (e) { out.backfillError = String(e); } }
  const l = await fetchLatest();
  await sb.from("fx_rates").upsert({ rate_date: l.date, rate: l.rate, source: l.source, fetched_at: new Date().toISOString() }, { onConflict: "rate_date" });
  out.latest = l; return out;
}

// ---- Stats ----
async function stats() {
  const today = istDate();
  const { data } = await sb.from("fx_rates").select("rate_date,rate,source").gte("rate_date", addDays(today, -400)).order("rate_date", { ascending: true });
  const rows = (data || []).map(r => ({ d: r.rate_date as string, r: Number(r.rate), s: r.source as string }));
  const upto = rows.filter(x => x.d <= today);
  if (!upto.length) return { rows, stats: null };
  const cur = upto[upto.length - 1]; const prev = upto.length > 1 ? upto[upto.length - 2] : null;
  const win = (n: number) => { const w = upto.filter(x => x.d >= addDays(cur.d, -(n - 1))); let lo = w[0], hi = w[0]; for (const x of w) { if (x.r < lo.r) lo = x; if (x.r > hi.r) hi = x; } return { lo, hi, n: w.length }; };
  return { rows, stats: { today: cur, yesterday: prev, week: win(7), month: win(30) } };
}

// ---- Email ----
const f = (n: number) => "₹" + n.toFixed(2);
const dm = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
function emailHtml(s: any) {
  const chg = s.yesterday ? s.today.r - s.yesterday.r : 0; const pct = s.yesterday ? chg / s.yesterday.r * 100 : 0;
  const col = chg > 0 ? "#15803d" : chg < 0 ? "#b91c1c" : "#475569"; const arrow = chg > 0 ? "▲" : chg < 0 ? "▼" : "•";
  const row = (a: string, b: string, c = "") => `<tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569">${a}</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#0f172a">${b}</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;text-align:right;color:#64748b;font-size:12px">${c}</td></tr>`;
  return `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px"><p style="margin:0 0 4px;color:#64748b;font-size:13px">${dm(s.today.d)} · 1 USD in Indian Rupees</p><p style="margin:0 0 14px;font-size:34px;font-weight:800;color:#0f172a">${f(s.today.r)} <span style="font-size:15px;color:${col}">${arrow} ${Math.abs(chg).toFixed(2)} (${Math.abs(pct).toFixed(2)}%) vs yesterday</span></p><table style="border-collapse:collapse;width:100%;border:1px solid #e2e8f0">` +
    row("Today", f(s.today.r), dm(s.today.d)) + (s.yesterday ? row("Yesterday", f(s.yesterday.r), dm(s.yesterday.d)) : "") +
    row("Lowest in the week", f(s.week.lo.r), dm(s.week.lo.d)) + row("Highest in the week", f(s.week.hi.r), dm(s.week.hi.d)) +
    row("Lowest in the month", f(s.month.lo.r), dm(s.month.lo.d)) + row("Highest in the month", f(s.month.hi.r), dm(s.month.hi.d)) +
    `</table><p style="margin:12px 0 0;color:#94a3b8;font-size:11px">Week = last 7 days, month = last 30 days. Market reference rate (${s.today.s}); bank rates will differ slightly. Sent automatically by Rugs Zone.</p></div>`;
}
async function sendReport(only?: string[]) {
  const st = (await stats()).stats; if (!st) throw new Error("No rates stored yet");
  let q = sb.from("fx_recipients").select("email").eq("active", true);
  const { data: rec } = await q; let to = (rec || []).map(r => r.email as string);
  if (only) to = only;
  if (!to.length) return { queued: 0 };
  const chg = st.yesterday ? st.today.r - st.yesterday.r : 0;
  const subject = `USD–INR today ${f(st.today.r)} (${chg >= 0 ? "▲" : "▼"} ${Math.abs(chg).toFixed(2)}) · week ${f(st.week.lo.r)}–${f(st.week.hi.r)}`;
  const html = emailHtml(st);
  await sb.from("deleg_outbox").insert(to.map(e => ({ to_email: e, subject, header_text: "Daily USD → INR rate", message_html: html, task_id: "FX-" + st.today.d })));
  return { queued: to.length, subject };
}

// ===========================================================================
// WhatsApp — the same daily rate on the company WhatsApp number (30 Nov 2026).
// The numbers live in fx_wa_recipients and are this list only: it is not the
// staff list, and nothing else about WhatsApp is touched. At 10 AM the 24-hour
// window is normally closed, so the approved template rz_fx_daily is used; if
// the person wrote to us in the last day, plain text goes instead. Every send
// is written to wa_log like every other WhatsApp message.
// ===========================================================================
type WaCfg = { enabled?: boolean; phone_number_id?: string; waba_id?: string; token?: string; api?: string; template_lang?: string };
const FX_WA_TPL = "rz_fx_daily";
async function waCfg(): Promise<WaCfg> {
  const { data } = await sb.from("rz_msg_settings").select("value").eq("key", "wa_cloud").maybeSingle();
  return (data?.value || {}) as WaCfg;
}
/* digits only, in E.164 order: a plain 10-digit Indian mobile becomes 91XXXXXXXXXX */
function waPhone(raw: string): string | null {
  let d = String(raw || "").replace(/[^0-9]/g, "");
  if (d.length === 10) d = "91" + d;
  else if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  if (d.length < 11 || d.length > 15) return null;
  return d;
}
/* one line, no newlines — a template variable may not carry them */
function waLine(s: any) {
  const chg = s.yesterday ? s.today.r - s.yesterday.r : 0;
  const move = s.yesterday ? (chg > 0 ? "▲ " : chg < 0 ? "▼ " : "• ") + Math.abs(chg).toFixed(2) + " vs yesterday" : "first day";
  return `${dm(s.today.d)}: 1 USD = ${f(s.today.r)} (${move}). Week ${f(s.week.lo.r)}–${f(s.week.hi.r)}, month ${f(s.month.lo.r)}–${f(s.month.hi.r)}.`;
}
function waText(s: any) {
  const chg = s.yesterday ? s.today.r - s.yesterday.r : 0;
  const arrow = chg > 0 ? "▲" : chg < 0 ? "▼" : "•";
  return `💵 *USD → INR · ${dm(s.today.d)}*\n\n1 USD = *${f(s.today.r)}*` +
    (s.yesterday ? `\n${arrow} ${Math.abs(chg).toFixed(2)} vs yesterday (${f(s.yesterday.r)})` : "\nFirst day of the history") +
    `\n\nWeek: ${f(s.week.lo.r)} – ${f(s.week.hi.r)}\nMonth: ${f(s.month.lo.r)} – ${f(s.month.hi.r)}` +
    `\n\nMarket reference rate — bank rates differ a little.\nReply STOP to stop these daily updates.`;
}
async function waPost(c: WaCfg, to: string, msg: Record<string, unknown>) {
  const r = await fetch(`https://graph.facebook.com/${c.api || "v25.0"}/${c.phone_number_id}/messages`, {
    method: "POST", headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...msg }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || ("HTTP " + r.status));
  return j?.messages?.[0]?.id as string | undefined;
}
async function waWindowOpen(phone: string) {
  const since = new Date(Date.now() - 23.5 * 3600e3).toISOString();
  const { count } = await sb.from("rz_wa_inbox").select("id", { count: "exact", head: true }).eq("from_phone", phone).gt("received_at", since);
  return (count || 0) > 0;
}
/* did this number ask us to stop after it was added? then it is paused, not written to */
async function waSaidStop(phone: string, since: string) {
  const { data } = await sb.from("rz_wa_inbox").select("received_at,text").eq("from_phone", phone)
    .or("text.ilike.stop%,text.ilike.unsubscribe%").gt("received_at", since).order("received_at", { ascending: false }).limit(1).maybeSingle();
  return data?.received_at as string | undefined;
}
/* is the template approved by Meta? asked at most every 30 minutes and remembered */
async function waTplStatus(force = false) {
  const cached: any = await meta("fx_wa_tpl");
  if (!force && cached && cached.at && Date.now() - Date.parse(cached.at) < 30 * 60000) return cached.status as string;
  const c = await waCfg();
  if (!c.token || !c.waba_id) return "no_config";
  let status = "unknown";
  try {
    const r = await fetch(`https://graph.facebook.com/${c.api || "v25.0"}/${c.waba_id}/message_templates?limit=100&fields=name,status`, { headers: { Authorization: "Bearer " + c.token } });
    const j = await r.json().catch(() => ({}));
    const t = (j?.data || []).find((x: any) => x.name === FX_WA_TPL);
    status = t ? String(t.status) : "missing";
  } catch (_e) { status = "unknown"; }
  await setMeta("fx_wa_tpl", { status, at: new Date().toISOString() });
  return status;
}
async function sendWaReport(only?: { id?: string; phone: string; name?: string | null; created_at?: string }[], by?: string) {
  const st = (await stats()).stats; if (!st) throw new Error("No rates stored yet");
  const c = await waCfg();
  if (!c.enabled || !c.token || !c.phone_number_id) return { sent: 0, failed: 0, off: true };
  let list = only;
  if (!list) {
    const { data } = await sb.from("fx_wa_recipients").select("id,phone,name,created_at").eq("active", true).order("created_at");
    list = (data || []) as any[];
  }
  if (!list!.length) return { sent: 0, failed: 0 };
  const line = waLine(st), body = waText(st);
  let sent = 0, failed = 0, stopped = 0; const errors: string[] = [];
  for (const r of list!) {
    try {
      if (r.id) {
        const sawStop = await waSaidStop(r.phone, r.created_at || new Date(0).toISOString());
        if (sawStop) {
          await sb.from("fx_wa_recipients").update({ active: false, stopped_at: sawStop, last_status: "stopped" }).eq("id", r.id);
          await sb.from("wa_log").insert({ to_phone: r.phone, template: null, params: [], kind: "fx_rate", ref_id: "FX-" + st.today.d, status: "skipped_opt_out", sent_by: by || "fx-api" });
          stopped++; continue;
        }
      }
      const open = await waWindowOpen(r.phone);
      const msg = open
        ? { type: "text", text: { body: body, preview_url: false } }
        : { type: "template", template: { name: FX_WA_TPL, language: { code: c.template_lang || "en" }, components: [{ type: "body", parameters: [{ type: "text", text: line }] }] } };
      const id = await waPost(c, r.phone, msg);
      await sb.from("wa_log").insert({ to_phone: r.phone, template: open ? null : FX_WA_TPL, params: open ? [] : [line], kind: "fx_rate", ref_id: "FX-" + st.today.d, status: "sent", wa_message_id: id || null, sent_by: by || "fx-api" });
      if (r.id) await sb.from("fx_wa_recipients").update({ last_sent_at: new Date().toISOString(), last_status: "sent", last_error: null }).eq("id", r.id);
      sent++;
    } catch (e) {
      const m = String((e as Error).message || e).slice(0, 300);
      errors.push(m);
      await sb.from("wa_log").insert({ to_phone: r.phone, template: FX_WA_TPL, params: [line], kind: "fx_rate", ref_id: "FX-" + st.today.d, status: "failed", error: m, sent_by: by || "fx-api" });
      if (r.id) await sb.from("fx_wa_recipients").update({ last_sent_at: new Date().toISOString(), last_status: "failed", last_error: m }).eq("id", r.id);
      failed++;
    }
  }
  return { sent, failed, stopped, line, error: errors[0] };
}

// ---- Auth for UI calls ----
async function who(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || s.revoked_at || new Date(s.expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,email,phone,is_admin,visible_modules,is_deleted").eq("doc_id", s.doc_id).maybeSingle();
  if (!d || d.is_deleted) return null;
  const can = d.is_admin === true || JSON.stringify(d.visible_modules || "").includes("fxrates");
  return can ? d : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({})); const a = b.action;
    if (a === "tick") {
      if (b.cron_key !== (await meta("fx_cron_key"))) return fail("forbidden", 403);
      const out: any = { refresh: await refresh() };
      const set: any = (await meta("fx_settings")) || {}; const today = istDate();
      if (set.enabled !== false && (await meta("fx_last_sent")) !== today && (b.force || out.refresh.latest.date === today)) { out.mail = await sendReport(); await setMeta("fx_last_sent", today); }
      else out.mail = "skipped";
      /* WhatsApp rides on the same tick, and can never stop the email */
      const wset: any = (await meta("fx_wa_settings")) || {};
      if (wset.enabled !== false && (await meta("fx_wa_last_sent")) !== today && (b.force || out.refresh.latest.date === today)) {
        try { out.wa = await sendWaReport(); if (!(out.wa as any).off) await setMeta("fx_wa_last_sent", today); }
        catch (e) { out.wa = { error: String(e) }; }
      } else out.wa = "skipped";
      return ok(out);
    }
    const me = await who(b.session_token); if (!me) return fail("Not allowed", 401);
    if (a === "fxState") {
      const s = await stats();
      const { data: rec } = await sb.from("fx_recipients").select("id,email,name,active").order("created_at");
      const { data: wrec } = await sb.from("fx_wa_recipients").select("id,phone,name,active,stopped_at,last_sent_at,last_status,last_error").order("created_at");
      return ok({
        ...s, recipients: rec || [], settings: await meta("fx_settings"), last_sent: await meta("fx_last_sent"),
        wa: {
          recipients: wrec || [], settings: await meta("fx_wa_settings"), last_sent: await meta("fx_wa_last_sent"),
          template: await waTplStatus(), my_phone: (me as any).phone || null,
        },
      });
    }
    if (a === "fxRefresh") return ok(await refresh());
    if (a === "fxRecipientSave") { const email = String(b.email || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Invalid email"); await sb.from("fx_recipients").upsert({ email, name: b.name || null, active: b.active !== false }, { onConflict: "email" }); return ok({}); }
    if (a === "fxRecipientDelete") { await sb.from("fx_recipients").delete().eq("id", b.id); return ok({}); }
    if (a === "fxSettings") { await setMeta("fx_settings", { enabled: b.enabled !== false }); return ok({}); }
    if (a === "fxSendTest") { return ok(await sendReport(me.email ? [me.email] : undefined)); }
    /* ---- WhatsApp ---- */
    if (a === "fxWaSave") {
      const phone = waPhone(b.phone || "");
      if (!phone) return fail("That doesn't look like a mobile number.");
      const patch: any = { phone, name: String(b.name || "").trim() || null, active: b.active !== false, added_by: me.name || me.doc_id };
      if (b.active !== false) { patch.stopped_at = null; patch.last_status = null; patch.last_error = null; }
      await sb.from("fx_wa_recipients").upsert(patch, { onConflict: "phone" });
      return ok({ phone });
    }
    if (a === "fxWaDelete") { await sb.from("fx_wa_recipients").delete().eq("id", b.id); return ok({}); }
    if (a === "fxWaSettings") { await setMeta("fx_wa_settings", { enabled: b.enabled !== false }); return ok({}); }
    if (a === "fxWaTemplate") { return ok({ template: await waTplStatus(true) }); }
    if (a === "fxWaSendTest") {
      const phone = waPhone(b.phone || (me as any).phone || "");
      if (!phone) return fail("Your login has no mobile number — add one in Admin → Staff, or add your number to the list above first.");
      const res: any = await sendWaReport([{ phone, name: me.name }], me.name || me.doc_id);
      if (res.off) return fail("WhatsApp sending is switched off in Admin → WhatsApp.");
      if (res.failed) return fail(res.error || "WhatsApp refused the message.");
      return ok(res);
    }
    if (a === "fxWaSendNow") {
      const res: any = await sendWaReport(undefined, me.name || me.doc_id);
      if (!res.off && (res.sent || res.failed)) await setMeta("fx_wa_last_sent", istDate());
      return ok(res);
    }
    return fail("Unknown action");
  } catch (e) { return fail(String(e), 500); }
});
