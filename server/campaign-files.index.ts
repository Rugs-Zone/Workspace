// campaign-files v2 - pictures, documents and saved templates for the Campaigns module.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (m: string, s = 400) => J({ ok: false, error: m }, s);
const BUCKET = "campaign-assets";
const IMG: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp" };
const DOC: Record<string, string> = { "application/pdf": "pdf", "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx", "application/vnd.ms-excel": "xls", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx", "application/vnd.ms-powerpoint": "ppt", "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx" };
const MAX_IMG = 1_500_000, MAX_DOC = 6_000_000;
async function sha256(s: string) { const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
async function who(token: string) {
  if (!token) return null;
  const { data: s } = await sb.from("deleg_sessions").select("doc_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || (s as any).revoked_at || new Date((s as any).expires_at) < new Date()) return null;
  const { data: d } = await sb.from("deleg_doers").select("doc_id,name,is_admin,visible_modules,is_deleted").eq("doc_id", (s as any).doc_id).maybeSingle();
  if (!d || (d as any).is_deleted) return null;
  return (d as any).is_admin === true || JSON.stringify((d as any).visible_modules || "").includes("campaigns") ? (d as any) : null;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({})); const me = await who(b.session_token); if (!me) return fail("Not allowed", 401);
    if (b.action === "tplList") {
      const { data } = await sb.from("cmp_templates").select("id,name,html,created_by,created_at").order("created_at", { ascending: false }).limit(100);
      return J({ ok: true, rows: data || [] });
    }
    if (b.action === "tplSave") {
      const name = String(b.name || "").trim().slice(0, 80), html = String(b.html || "");
      if (!name) return fail("Give the template a name."); if (!html.trim()) return fail("There is nothing to save yet."); if (html.length > 400_000) return fail("This design is too large to save.");
      const { data, error } = await sb.from("cmp_templates").insert({ name, html, created_by: me.name || me.doc_id }).select("id,name,html,created_by,created_at").single();
      if (error) return fail(error.message); return J({ ok: true, row: data });
    }
    if (b.action === "tplDelete") { await sb.from("cmp_templates").delete().eq("id", b.id); return J({ ok: true }); }
    if (b.action === "assetList") {
      const { data } = await sb.from("cmp_assets").select("id,kind,name,url,mime,bytes,width,height,created_at").order("created_at", { ascending: false }).limit(300);
      return J({ ok: true, rows: data || [] });
    }
    if (b.action === "assetUpload") {
      const mime = String(b.mime || "").toLowerCase(); const kind = IMG[mime] ? "image" : DOC[mime] ? "file" : "";
      if (!kind) return fail("This file type is not allowed. Use JPG, PNG, GIF, WebP, PDF, Word, Excel or PowerPoint.");
      const raw = String(b.data || "").replace(/^data:[^,]*,/, ""); let bin: Uint8Array;
      try { bin = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)); } catch { return fail("The file could not be read."); }
      if (!bin.length) return fail("The file is empty.");
      if (bin.length > (kind === "image" ? MAX_IMG : MAX_DOC)) return fail(kind === "image" ? "The picture is over 1.5 MB. Pick a smaller one." : "The document is over 6 MB. Send a smaller file or share a link instead.");
      const ext = IMG[mime] || DOC[mime]; const base = String(b.name || "file").replace(/\.[^.]+$/, "").normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).toLowerCase() || "file";
      const path = new Date().toISOString().slice(0, 7) + "/" + crypto.randomUUID().slice(0, 8) + "-" + base + "." + ext;
      const up = await sb.storage.from(BUCKET).upload(path, bin, { contentType: mime, upsert: false, cacheControl: "31536000" });
      if (up.error) return fail("Upload failed: " + up.error.message);
      const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      const { data, error } = await sb.from("cmp_assets").insert({ kind, name: String(b.name || base + "." + ext).slice(0, 120), path, url, mime, bytes: bin.length, width: +b.width || null, height: +b.height || null, created_by: me.name || me.doc_id }).select("id,kind,name,url,mime,bytes,width,height,created_at").single();
      if (error) return fail(error.message);
      return J({ ok: true, asset: data });
    }
    if (b.action === "assetDelete") {
      const { data: a } = await sb.from("cmp_assets").select("path").eq("id", b.id).maybeSingle(); if (!a) return J({ ok: true });
      await sb.storage.from(BUCKET).remove([(a as any).path]); await sb.from("cmp_assets").delete().eq("id", b.id); return J({ ok: true });
    }
    return fail("Unknown action");
  } catch (e) { console.error("campaign-files", e); return fail(String((e as Error).message || e).slice(0, 200), 500); }
});
