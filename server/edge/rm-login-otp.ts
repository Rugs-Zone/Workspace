// rm-login-otp - 14 Dec 2026: sends the Rugs Email sign-in code on WhatsApp (authentication template rz_login_code).
// Called only by the office mail server, with its Supabase service key (checked by reading a service-only row).
// The office server makes and checks the code; this function only finds the person's number and sends it.
// The code itself is never stored here: wa_log keeps "******".
import { createClient } from "jsr:@supabase/supabase-js@2";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const J = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });
const TPL = "rz_login_code";
type WaCfg = { enabled?: boolean; phone_number_id?: string; waba_id?: string; token?: string; api?: string };
async function cfg(): Promise<WaCfg> { const { data } = await sb.from("rz_msg_settings").select("value").eq("key", "wa_cloud").maybeSingle(); return (data?.value || {}) as WaCfg; }
function waPhone(raw: string): string | null {
  let d = String(raw || "").replace(/[^0-9]/g, "");
  if (d.length === 10) d = "91" + d; else if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return d.length >= 11 && d.length <= 15 ? d : null;
}
/* the caller must hold a service-level key: with it, the service-only row wa_cloud is readable */
async function isServer(req: Request) {
  const k = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!k) return false;
  if (k === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return true;
  try { const c = createClient(URL_, k, { auth: { persistSession: false } }); const { data } = await c.from("rz_msg_settings").select("key").eq("key", "wa_cloud").maybeSingle(); return !!data; } catch { return false; }
}
async function cronOk(key: string) { const { data } = await sb.from("pe_kv").select("v").eq("k", "cron_key").maybeSingle(); return !!key && key === data?.v; }
async function phoneOf(login: string) {
  const { data: w } = await sb.from("rm_login_wa").select("doc_id").eq("login", login.toLowerCase()).maybeSingle();
  if (!w) return null;
  const { data: d } = await sb.from("deleg_doers").select("phone,is_deleted").eq("doc_id", w.doc_id).maybeSingle();
  if (!d || d.is_deleted) return null;
  return waPhone(d.phone || "");
}
Deno.serve(async (req) => {
  try {
    const b = await req.json().catch(() => ({}));
    const c = await cfg(), G = "https://graph.facebook.com/" + (c.api || "v21.0");
    if (b.action === "tplCreate" || b.action === "tplStatus") {
      if (!(await cronOk(b.key))) return J({ ok: false, error: "forbidden" }, 403);
      if (b.action === "tplStatus") {
        const r = await fetch(`${G}/${c.waba_id}/message_templates?name=${TPL}&fields=name,status,category,rejected_reason`, { headers: { Authorization: "Bearer " + c.token } });
        return J({ ok: true, j: await r.json().catch(() => ({})) });
      }
      const r = await fetch(`${G}/${c.waba_id}/message_templates`, { method: "POST", headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
        body: JSON.stringify({ name: TPL, language: "en", category: "AUTHENTICATION", components: [
          { type: "BODY", add_security_recommendation: true }, { type: "FOOTER", code_expiration_minutes: 5 },
          { type: "BUTTONS", buttons: [{ type: "OTP", otp_type: "COPY_CODE", text: "Copy code" }] }] }) });
      return J({ ok: r.ok, j: await r.json().catch(() => ({})) });
    }
    if (!(await isServer(req))) return J({ ok: false, error: "forbidden" }, 403);
    const login = String(b.login || "").trim().toLowerCase();
    if (b.action === "has") { const p = await phoneOf(login); return J({ ok: true, has: !!p, last4: p ? p.slice(-4) : "" }); }
    if (b.action === "send") {
      const code = String(b.code || "");
      if (!/^\d{6}$/.test(code)) return J({ ok: false, error: "bad code" }, 400);
      const to = await phoneOf(login);
      if (!to) return J({ ok: false, error: "no_number" });
      if (!c.token || !c.phone_number_id || c.enabled === false) return J({ ok: false, error: "whatsapp_off" });
      const r = await fetch(`${G}/${c.phone_number_id}/messages`, { method: "POST", headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "template", template: { name: TPL, language: { code: "en" },
          components: [{ type: "body", parameters: [{ type: "text", text: code }] }, { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] }] } }) });
      const j: any = await r.json().catch(() => ({}));
      const id = j?.messages?.[0]?.id || null, err = r.ok ? null : String(j?.error?.message || ("HTTP " + r.status)).slice(0, 300);
      await sb.from("wa_log").insert({ to_phone: to, template: TPL, params: ["******"], kind: "login_code", ref_id: login, status: r.ok ? "sent" : "failed", wa_message_id: id, error: err, sent_by: "rugs-email" });
      return J(r.ok ? { ok: true, last4: to.slice(-4) } : { ok: false, error: err });
    }
    return J({ ok: false, error: "unknown action" }, 400);
  } catch (e) { return J({ ok: false, error: String(e).slice(0, 300) }, 500); }
});
