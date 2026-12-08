const fs=require('fs');const f='server/local-server/rugs-mail.bundle.mjs';let s=fs.readFileSync(f,'utf8');
if(s.includes('__bigbody')){console.log('already');process.exit(0)}
const helper=`/* __bigbody 8 Dec 2026: Gmail leaves a very large text/html (pictures inside) as an attachment id, with no data; partOf() then found nothing and the mail was saved and shown with no words */
function bigPart(p, mime2) {
  if (!p) return null;
  if (p.mimeType === mime2 && !p.body?.data && p.body?.attachmentId) return p.body.attachmentId;
  for (const c of p.parts || []) { const r = bigPart(c, mime2); if (r) return r; }
  return null;
}
async function bigText(box, m) {
  try {
    const aid = bigPart(m.payload, "text/plain") || bigPart(m.payload, "text/html");
    if (!aid) return "";
    const isHtml = !bigPart(m.payload, "text/plain");
    const rt = await gToken(box, READ);
    const a = await gmail(rt, "messages/" + m.id + "/attachments/" + aid);
    const raw = a && a.data ? dec(a.data) : "";
    return isHtml ? htmlToText(raw.slice(0, 3e5)) : raw;
  } catch (e) { console.log("[bigbody] failed", m && m.id, String(e && e.message || e).slice(0, 120)); return ""; }
}
`;
s=s.replace('async function saveMessage(box, m, sentBy = null) {',helper+'async function saveMessage(box, m, sentBy = null) {');
const a='if (!text && html) text = htmlToText(html.slice(0, 15e4));\n  const atts = attachments(m.payload);';
if(!s.includes(a))throw new Error('save spot');
s=s.replace(a,'if (!text && html) text = htmlToText(html.slice(0, 15e4));\n  if (!text && !html) text = await bigText(box, m);   /* __bigbody */\n  const atts = attachments(m.payload);');
const b='const text = partOf(gm.payload, "text/plain") || (html ? htmlToText(html.slice(0, 15e4)) : "");';
if(!s.includes(b))throw new Error('thread spot');
s=s.replace(b,'let text = partOf(gm.payload, "text/plain") || (html ? htmlToText(html.slice(0, 15e4)) : "");\n    if (!text && !html) text = await bigText(box, gm);   /* __bigbody */');
fs.writeFileSync(f,s);console.log('ok');
