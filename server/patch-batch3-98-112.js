// 24 Dec 2026, bugs 98, 99, 100, 106, 108, 112.
// node server/mailapp-b64.js decode && node server/patch-batch3-98-112.js && node server/mailapp-b64.js encode
const fs = require("fs"), APP = "2026-12-24-19", SRV = "2026-12-24-j";
function file(path) {
  let s = fs.readFileSync(path, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  return { has: m => s.includes(m), rep(a, b) { if (s.split(a).length !== 2) throw new Error("not found exactly once in " + path + ": " + a.slice(0, 70)); s = s.replace(a, () => b); },
    sub(re, b) { if (!re.test(s)) throw new Error("not found in " + path + ": " + re); s = s.replace(re, b); }, save() { fs.writeFileSync(path, crlf ? s.replace(/\n/g, "\r\n") : s); } };
}
const g = file("server/local-server/rugs-mail.bundle.mjs"), e = file(".tmp/email.html"), v = file("mail-v2.js");
if (g.has("__tries98")) { console.log("already done"); process.exit(0); }

/* 98: one retry rule for a file: at most 4 tries in all, 45 seconds in all */
g.rep('async function gmail(tok, path, init2) {\n  let last = "";\n  for (let i = 0; i < 3; i++) {\n', 'async function gmail(tok, path, init2) {\n  let last = "";\n  const tries = init2?.once ? 1 : 3;   /* __tries98 */\n  for (let i = 0; i < tries; i++) {\n');
g.rep("      await new Promise((s) => setTimeout(s, 1e3 * (i + 1)));\n      continue;\n", "      if (i < tries - 1) await new Promise((s) => setTimeout(s, 1e3 * (i + 1)));\n      continue;\n");
g.rep("      if (i < 2 && (!init2?.method", "      if (i < tries - 1 && (!init2?.method");
g.rep("        let err;\n        for (let i = 0; i < 4; i++) {\n          try { return await gmail(tok, path); } catch (e) {\n            err = e;\n", '        let err;\n        const until = Date.now() + 45000;\n        for (let i = 0; i < 4; i++) {\n          try { return await gmail(tok, path, { once: true, signal: AbortSignal.timeout(Math.max(1000, until - Date.now())) }); } catch (e) {\n            err = e;\n            if (e && e.name === "TimeoutError") throw new E("Gmail did not answer in time - please try again", 504);\n');
g.rep("            await new Promise((s) => setTimeout(s, 1500 * (i + 1)));\n          }\n", "            if (i === 3 || Date.now() + 1500 * (i + 1) >= until) break;\n            await new Promise((s) => setTimeout(s, 1500 * (i + 1)));\n          }\n");

/* 100: a recovered mail's pictures are asked for with the id Gmail has now */
g.rep("if (html) html = withCidLinks(x.gmail_id, gm.payload, html, allIx);", "if (html) html = withCidLinks(gm.id || x.gmail_id, gm.payload, html, allIx);   /* __pic100 */");

/* 99: every download of an attachment loads it the same way as the preview, so the saved copy is used */
e.rep("api('attachment',attDupSz(t.msgs[a.mi],a)?{mailbox:t.box,gmailId:a.gid,name:a.name,size:a.size}:{mailbox:t.box,gmailId:a.gid,name:a.name}).then(r=>{", "attBytes(t.box,a.gid,a.name,attDupSz(t.msgs[a.mi],a)).then(r=>{/* __one99 */");
e.rep("    const bin=atob(r.b64||''),u8=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u8[k]=bin.charCodeAt(k);\n    a.file=new File([u8],a.name,", "    a.file=new File([r.u8],a.name,");
e.rep(" attFetch(box,gid,name,sz).then(r=>{\n  saveFile(b64Bytes(r.b64),name,r.mime)})", " attBytes(box,gid,name,sz).then(r=>{\n  saveFile(r.u8,name,r.mime)})");
e.rep("return api('attachment', it.sz ? { mailbox: t.box, gmailId: it.gid, name: it.name, size: it.sz } : { mailbox: t.box, gmailId: it.gid, name: it.name })", "return attBytes(t.box, it.gid, it.name, it.sz || 0)");
e.rep("zip.file(nm, r.b64 || '', { base64: true });", "zip.file(nm, r.u8);");

/* 106: a row that stands for one mail is judged by that mail alone */
e.rep("const hasAtt=t=>!!t.att||", "const hasAtt=t=>t._one||t._oneAtt?/* __own106 */!!t.att:!!t.att||");
e.rep(" if(o.att&&!t.msgs.some(m=>(m.atts||[]).length||(m.files||[]).length)&&!t.att)return false;", " if(o.att&&!(t._one||t._oneAtt?!!t.att:t.att||t.msgs.some(m=>(m.atts||[]).length||(m.files||[]).length)))return false;");
e.rep("    p.pre=String(m.body||'').replace(/\\s+/g,' ').slice(0,200);\n    p.unread=false;", "    p.pre=String(m.body||'').replace(/\\s+/g,' ').slice(0,200);\n    p._oneAtt=1;\n    p.unread=false;");

/* 108: the app remembers how the Drive copy ended and says so */
e.rep("files:m.drive_status==='done'?(m.drive_files||[]):null}", "files:m.drive_status==='done'?(m.drive_files||[]):null,ds:m.drive_status||''}");
e.rep("window.rzAttSplit=attSplit;", "window.rzDriveNote=(m,x)=>(x&&(x.link||x.big))?'':m.ds==='error'?'Drive copy failed':m.ds==='done'?'not copied to Drive':m.ds==='none'?'':(m.files||[]).length?'':'copying to Drive…';/* __note108 */\nwindow.rzAttSplit=attSplit;");
v.rep('  function attCards(m, t) {\n', '  function note108(m, x) { return typeof window.rzDriveNote === "function" ? window.rzDriveNote(m, x) : (!x.link && !(m.files || []).length ? "copying to Drive…" : ""); }\n  function attCards(m, t) {\n');
v.rep("saving: !x.link && !(m.files || []).length });", 'note: note108(m, x), saving: /copying/.test(note108(m, x)) });');
v.rep('link: "", saving: true }); });', 'link: "", note: note108(m, x), saving: /copying/.test(note108(m, x)) }); });');
v.rep('a.saving ? " · copying to Drive…" : ""', 'a.note ? " · " + txt(a.note) : ""');

/* 112: ZIP, video and sound open in the same viewer wherever you click */
v.rep("  function vwShow(items, i, opener) {\n", '  function vwShow(items, i, opener) {\n    var one = items[i];   /* __one112 */\n    if (one && /\\.(zip|mp4|webm|mov|mp3|wav|ogg|m4a)$/i.test(one.name || "") && typeof window.previewAtt === "function") {\n      vwClose(); window.previewAtt(one.box, one.gid, one.name, items.filter(function (x) { return x.name === one.name; }).length > 1 ? one.size : 0); return;\n    }\n');

e.sub(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + APP + "'");
g.save(); e.save(); v.save(); fs.writeFileSync("mail-version.txt", APP); fs.writeFileSync("server/local-server/version.txt", SRV); console.log("patched", APP, SRV);
