// 23 Dec 2026, bug 15: search missed mail in personal folders. node server/mailapp-b64.js decode && node this && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", G = "server/local-server/rugs-mail-list.bundle.mjs", B = "2026-12-23-7";
const patch = (file, mark, list) => { let s = fs.readFileSync(file, "utf8"); if (s.includes(mark)) return null; const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  for (const [a, b] of list) { if (s.split(a).length !== 2) throw new Error(file + ": not found exactly once: " + a.slice(0, 70)); s = s.replace(a, () => b); } return crlf ? s.replace(/\n/g, "\r\n") : s; };
let s = patch(F, "__find15", [
  ["if(o.in&&!(t.folder===o.in||", "if(o.in&&!(/* __find15: any capitals, and MY folders */String(t.folder||'').toLowerCase()===o.in||(window.rzPfold&&(t.msgs||[]).some(m=>String(window.rzPfold.map()[(m&&m.gid)||(t.id+'@'+(m&&m.at))]||'').toLowerCase()===o.in))||"],
  ["t.msgs.forEach(function(m,i){if(map[key(t,m)]!==F||have[t.id+'|'+i])return;",
   "if(q&&!(qMatch(t,parseQ(q))||(FND.q===q&&FND.ids.has(t.id))||(SEARCH_HITS&&SEARCH_Q===q&&SEARCH_HITS.has(t.box+'|'+gidOf(t)))))return;   /* __find15: a search shows only what matches */\n    t.msgs.forEach(function(m,i){if(map[key(t,m)]!==F||have[t.id+'|'+i])return;"]]);
if (s) { s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'"); fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); }
const g = patch(G, "__find15", [
  ["async function rzFind(boxes, words, limit, deep, ids, f, offset) {", "async function rzFind(boxes, words, limit, deep, ids, f, offset, mine) {"],
  ["  if (ids && ids.length) {\n    vals.push(", `  /* __find15 23 Dec 2026: "in:" means the shared folder (any capitals) OR mails in my own folder, in every branch */
  const pIn = f.in && P(String(f.in).toLowerCase()), pMine = f.in && P(mine || []);
  const inF = (a) => "(exists (select 1 from rm_threads tf where tf.mailbox = " + a + ".mailbox and tf.gmail_thread_id = " + a + ".gmail_thread_id and lower(tf.folder) = " + pIn + ")" +
    " or exists (select 1 from rm_messages mf where mf.mailbox = " + a + ".mailbox and mf.gmail_thread_id = " + a + ".gmail_thread_id and mf.gmail_id = any(" + pMine + "::text[])))";
  if (ids && ids.length) {
    vals.push(`],
  ["    keys = \"select z.mailbox, z.gmail_thread_id from unnest($2::text[], $3::text[])", "    keys = \"select z.mailbox, z.gmail_thread_id from unnest($\" + (vals.length - 1) + \"::text[], $\" + vals.length + \"::text[])"],
  ["    keys =\n      \"(select th2.mailbox", "    if (f.in) { thC.push(inF(\"th2\")); mC.push(inF(\"m2\")); }\n    keys =\n      \"(select th2.mailbox"],
  ["      if (f.att) c3.push(\"m3.has_attachments\");", "      if (f.in) c3.push(inF(\"m3\"));\n      if (f.att) c3.push(\"m3.has_attachments\");"],
  ["    (f.in ? \" where th.folder = \" + P(String(f.in).toLowerCase()) : \"\") +", "    (f.in ? \" where \" + inF(\"th\") : \"\") +"],
  ["select(\"id,role,dept_id,access,active\").eq(\"id\", s.user_id)", "select(\"id,role,dept_id,access,active,prefs\").eq(\"id\", s.user_id)"],
  ["const j = await rzFind(boxes2, words, p.limit, deep, ids, f, p.offset);",
   "const mine = f.in ? Object.entries((u.prefs && u.prefs.pfold) || {}).filter(([k, v]) => !k.includes(\"@\") && String(v).toLowerCase() === String(f.in).toLowerCase()).map(([k]) => k) : [];\n        const j = await rzFind(boxes2, words, p.limit, deep, ids, f, p.offset, mine);"]]);
if (g) { fs.writeFileSync(G, g); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-e"); }
console.log("patched app " + (s ? B : "(already)") + " server " + (g ? "2026-12-23-e" : "(already)"));
