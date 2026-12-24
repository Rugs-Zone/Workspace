// 24 Dec 2026, bugs 85, 90, 92, 94, 96, 97.
// node server/mailapp-b64.js decode && node server/patch-batch2-85-97.js && node server/mailapp-b64.js encode
const fs = require("fs"), APP = "2026-12-24-18", SRV = "2026-12-24-i";
function file(path) {
  let s = fs.readFileSync(path, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  return { has: m => s.includes(m), rep(a, b) { if (s.split(a).length !== 2) throw new Error("not found exactly once in " + path + ": " + a.slice(0, 70)); s = s.replace(a, () => b); },
    sub(re, b) { if (!re.test(s)) throw new Error("not found in " + path + ": " + re); s = s.replace(re, b); }, save() { fs.writeFileSync(path, crlf ? s.replace(/\n/g, "\r\n") : s); } };
}
const g = file("server/local-server/rugs-mail.bundle.mjs"), l = file("server/local-server/rugs-mail-list.bundle.mjs"), e = file(".tmp/email.html");
if (g.has("__inner85")) { console.log("already done"); process.exit(0); }

/* 85: fetch every file inside the attached mail before writing it out, and check its size */
g.rep("        const raw = rfc822Raw(a2.part);\n", '        const fill = async (q) => {   /* __inner85 */\n          if ((q.parts || []).length) { for (const c of q.parts) await fill(c); return; }\n          const b = q.body;\n          if (!b) return;\n          if (!b.data && b.attachmentId) b.data = (await gTry(`messages/${mid}/attachments/${b.attachmentId}`)).data || "";\n          if (b.size && Buffer.from(String(b.data || ""), "base64").length < b.size) throw new E("Gmail did not send the whole file inside this attached mail - please try again");\n        };\n        await fill(a2.part);\n        const raw = rfc822Raw(a2.part);\n');

/* 96: every upload is written down at once and never repeated. 97: a mailbox with a Drive setup problem is left out for 15 minutes */
g.rep('  const cols = "mailbox,gmail_id,gmail_thread_id,direction,from_email,to_text,sent_at,attachments,drive_tries";\n', '  const cols = "mailbox,gmail_id,gmail_thread_id,direction,from_email,to_text,sent_at,attachments,drive_tries,drive_files";\n  const off = driveCopy.off || (driveCopy.off = /* @__PURE__ */ new Map());   /* __drive97 */\n  for (const [box, at] of off) if (Date.now() - at > 9e5) off.delete(box);\n  const skip = (q) => { for (const box of off.keys()) q = q.neq("mailbox", box); return q; };\n  let setup = "";\n');
g.rep('const { data: fresh } = await sb.from("rm_messages").select(cols).eq("has_attachments", true)', 'const { data: fresh } = await skip(sb.from("rm_messages").select(cols)).eq("has_attachments", true)');
g.rep('const { data: retry } = await sb.from("rm_messages").select(cols).eq("drive_status", "error")', 'const { data: retry } = await skip(sb.from("rm_messages").select(cols)).eq("drive_status", "error")');
g.rep("    const files = [];\n    try {\n", "    if (off.has(m.mailbox)) continue;\n    const files = [];\n    const had = (Array.isArray(m.drive_files) ? m.drive_files : []).filter((f) => f && f.id && f.name);   /* __drive96 */\n    try {\n");
g.rep("      for (const a of atts) {\n        if ((a.size || 0) > MAX_FILE) {", "      for (const a of atts) {\n        const k = had.findIndex((f) => f.name === a.name && f.size === a.size);\n        if (k >= 0) { files.push(had.splice(k, 1)[0]); continue; }\n        if ((a.size || 0) > MAX_FILE) {");
g.rep("        files.push({ name: a.name, size: a.size, id: f.id, link: f.webViewLink });\n", '        files.push({ name: a.name, size: a.size, id: f.id, link: f.webViewLink });\n        const kept = await sb.from("rm_messages").update({ drive_files: files.concat(had) }).eq("mailbox", m.mailbox).eq("gmail_id", m.gmail_id);\n        if (kept.error) throw new Error("could not record the Drive copy: " + kept.error.message);\n');
g.rep("      if (/drive\\.file|Drive API is off|has not allowed/i.test(msg)) return { error: msg };\n", '      if (/drive\\.file|Drive API is off|has not allowed/i.test(msg)) {\n        off.set(m.mailbox, Date.now()); setup = msg;\n        console.log("Drive copy off for 15 min:", m.mailbox, msg);\n        continue;\n      }\n');
g.rep('update({ drive_status: "error", drive_files: [{ error: msg.slice(0, 200) }],', 'update({ drive_status: "error", drive_files: [...files, ...had, { error: msg.slice(0, 200) }],');
g.rep("  return { saved: n };\n}\nasync function aiHeld()", "  return setup ? { saved: n, error: setup } : { saved: n };\n}\nasync function aiHeld()");

/* 94: search results carry the whole file list with full names */
l.rep("'name', left(a->>'name', 120)", "'name', a->>'name'");
l.rep("40000) limit 12) z)", "40000) limit 200) z)");
l.rep("'name', left(f->>'name', 120)", "'name', f->>'name'");

/* 90: the Gmail file list stays; Drive only adds its links */
e.rep(" const list=dr.length?dr:(m.atts||[]).filter(x=>x&&x.name);\n", " const used=new Set(),list=(m.atts||[]).filter(x=>x&&x.name).map(a=>{   /* __keep90 */\n  const i=dr.findIndex((f,i)=>!used.has(i)&&f.name===a.name&&(!f.size||!a.size||f.size===a.size));\n  if(i<0)return a;used.add(i);return Object.assign({},a,dr[i])});\n dr.forEach((f,i)=>{if(!used.has(i))list.push(f)});\n");
e.rep("  const a=Object.assign({},meta(x.name),x);\n", "  const a=Object.assign({},meta(x.name),x);/* x already holds its own Gmail details */\n");

/* 92: pages that have scrolled far away give their memory back */
e.rep(" const draw=w=>{const g=gen,i=+w.dataset.p;w.dataset.done='1';\n  doc.getPage(i).then(p=>{if(g!==gen)return;\n", " let tok=0;const drop=w=>{delete w.dataset.done;const c=w.querySelector('canvas');if(c)c.width=c.height=0;w.innerHTML=''};/* __near92 */\n const draw=w=>{const g=gen,i=+w.dataset.p,mine=w.dataset.done=String(++tok);\n  doc.getPage(i).then(p=>{if(g!==gen||w.dataset.done!==mine)return;\n");
e.rep("return p.render({canvasContext:cv.getContext('2d'),viewport:vq}).promise.then(()=>{if(g!==gen)return;", "return p.render({canvasContext:cv.getContext('2d'),viewport:vq}).promise.then(()=>{if(g!==gen||w.dataset.done!==mine){cv.width=cv.height=0;return}");
e.rep("es.forEach(e=>{if(e.isIntersecting&&!e.target.dataset.done)draw(e.target)})", "es.forEach(e=>{const w=e.target;if(e.isIntersecting){if(!w.dataset.done)draw(w)}else if(w.dataset.done)drop(w)})");

e.sub(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + APP + "'");
g.save(); l.save(); e.save(); fs.writeFileSync("mail-version.txt", APP); fs.writeFileSync("server/local-server/version.txt", SRV); console.log("patched", APP, SRV);
