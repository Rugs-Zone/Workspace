// wa-admin — INBOX + REPLY actions (add to the existing wa-admin function, v2 -> v3).
// Paste the three helper lines near the other helpers, and the three `if (action === ...)` blocks
// just before the final `return json({ ok: false, error: "unknown action: " ...`.
// No new tables or columns: reads rz_wa_inbox (staff -> us) and wa_log (us -> staff).
// Same rules as the rest of wa-admin: admin/manager only, token never leaves the server.

// ---- helpers (put after windowOpen) -------------------------------------------------------
const last10 = (p: unknown) => String(p ?? "").replace(/[^0-9]/g, "").slice(-10);
async function nameMap(): Promise<Record<string, { doc_id: string; name: string; off: boolean }>> {
  const { data } = await sb.from("deleg_doers").select("doc_id,name,delegation_name,phone,wa_alerts_off").eq("is_deleted", false).limit(2000);
  const m: Record<string, { doc_id: string; name: string; off: boolean }> = {};
  for (const d of data || []) { const k = last10(d.phone); if (k.length === 10) m[k] = { doc_id: d.doc_id, name: d.delegation_name || d.name || d.doc_id, off: !!d.wa_alerts_off }; }
  return m;
}
const inboxText = (r: any) => r.text || r.payload?.button?.text || r.payload?.interactive?.button_reply?.title || r.payload?.interactive?.list_reply?.title || (r.type && r.type !== "text" ? "[" + r.type + "]" : "");

// ---- actions -------------------------------------------------------------------------------

// waInbox — one row per phone number, newest first.
if (action === "waInbox") {
  mustManage(me);
  const limit = Math.min(Math.max(Number(body.limit) || 200, 1), 300);
  const [ins, outs, names] = await Promise.all([
    sb.from("rz_wa_inbox").select("from_phone,type,text,payload,received_at").order("received_at", { ascending: false }).limit(1500),
    sb.from("wa_log").select("to_phone,template,params,created_at,status").order("created_at", { ascending: false }).limit(1500),
    nameMap(),
  ]);
  const by: Record<string, any> = {};
  for (const r of ins.data || []) {
    const p = r.from_phone; if (!p) continue;
    const c = by[p] ||= { phone: p, last_in_at: r.received_at, last_at: r.received_at, last_dir: "in", last_text: inboxText(r) };
    if (!c.last_in_at) c.last_in_at = r.received_at;   // rows arrive newest first
  }
  for (const r of outs.data || []) {
    const p = r.to_phone; if (!p || !by[p]) continue;   // only people who have written to us
    if (new Date(r.created_at) > new Date(by[p].last_at)) { by[p].last_at = r.created_at; by[p].last_dir = "out"; by[p].last_text = Array.isArray(r.params) ? String(r.params[0] ?? "") : ""; }
  }
  const rows = Object.values(by).map((c: any) => { const n = names[last10(c.phone)]; return { ...c, name: n?.name || "", doc_id: n?.doc_id || null, pretty: pretty(c.phone) }; })
    .sort((a: any, b: any) => +new Date(b.last_at) - +new Date(a.last_at)).slice(0, limit);
  return ok(rows);
}

// waThread — both directions with one number, oldest first.
if (action === "waThread") {
  mustManage(me);
  const phone = msisdn(body.phone); if (!phone) err("That is not a usable Indian mobile number.", 400);
  const limit = Math.min(Math.max(Number(body.limit) || 200, 1), 400);
  const [ins, outs, names] = await Promise.all([
    sb.from("rz_wa_inbox").select("id,type,text,payload,received_at").eq("from_phone", phone).order("received_at", { ascending: false }).limit(limit),
    sb.from("wa_log").select("id,template,params,kind,status,error,sent_by,created_at").eq("to_phone", phone).order("created_at", { ascending: false }).limit(limit),
    nameMap(),
  ]);
  const byIds = [...new Set((outs.data || []).map((r: any) => r.sent_by).filter((x: string) => x && x !== "job"))];
  const who: Record<string, string> = {};
  if (byIds.length) { const { data } = await sb.from("deleg_doers").select("doc_id,name,delegation_name").in("doc_id", byIds); for (const d of data || []) who[d.doc_id] = d.delegation_name || d.name || d.doc_id; }
  const msgs = [
    ...(ins.data || []).map((r: any) => ({ id: "i" + r.id, dir: "in", at: r.received_at, type: r.type, text: inboxText(r) })),
    ...(outs.data || []).map((r: any) => ({ id: "o" + r.id, dir: "out", at: r.created_at, type: r.template ? "template" : "text", text: Array.isArray(r.params) ? String(r.params[0] ?? "") : "", template: r.template, status: r.status, error: r.error, by_name: r.sent_by === "job" ? "Rugs Zone" : (who[r.sent_by] || "") })),
  ].sort((a, b) => +new Date(a.at) - +new Date(b.at)).slice(-limit);
  const lastIn = (ins.data || [])[0]?.received_at || null;
  const n = names[last10(phone)];
  return ok({ phone, pretty: pretty(phone), name: n?.name || "", alerts_off: !!n?.off, last_in_at: lastIn, messages: msgs });
}

// waReply — free text inside the 24-hour window; otherwise only as an approved template, and only if asked for.
if (action === "waReply") {
  mustManage(me);
  const c = await cfg();
  if (!c.enabled || !c.token) err("WhatsApp is switched off in settings.", 400);
  const to = msisdn(body.phone); if (!to) err("That is not a usable Indian mobile number.", 400);
  const text = str(body.text, 1000); if (!text) err("Write a message first.", 400);
  const open = await windowOpen(to);
  if (!open && !body.as_template) err("The 24-hour window is closed. Send it as a notice instead.", 409, "WINDOW_CLOSED");
  if (!open) {
    const n = (await nameMap())[last10(to)];
    if (n?.off) err("This person has switched WhatsApp alerts off, so a notice cannot be sent.", 403);
  }
  const msg = open
    ? { type: "text", text: { body: text, preview_url: false } }
    : { type: "template", template: { name: "rz_notice", language: { code: c.template_lang || "en" }, components: [{ type: "body", parameters: [{ type: "text", text: text.replace(/[\r\n\t]+/g, " ").slice(0, 900) }] }] } };
  const row = { to_phone: to, to_doc_id: (await nameMap())[last10(to)]?.doc_id || null, template: open ? null : "rz_notice", params: [text], kind: "reply", sent_by: me.doc_id };
  try {
    const j = await graphPost(c, `${c.phone_number_id}/messages`, { messaging_product: "whatsapp", recipient_type: "individual", to, ...msg });
    await sb.from("wa_log").insert({ ...row, status: "sent", wa_message_id: j?.messages?.[0]?.id || null });
    return ok({ sent: true, to: pretty(to), how: open ? "free text" : "notice message" });
  } catch (e) {
    const m = String((e as Error).message).slice(0, 400);
    await sb.from("wa_log").insert({ ...row, status: "failed", error: m });
    err("WhatsApp refused it: " + m, 400);
  }
}
