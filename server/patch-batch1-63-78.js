// 24 Dec 2026, bugs 63, 64, 65, 67, 68, 78.
// node server/mailapp-b64.js decode && node server/patch-batch1-63-78.js && node server/mailapp-b64.js encode
const fs = require("fs"), APP = "2026-12-24-17", SRV = "2026-12-24-h";
function file(path) {
  let s = fs.readFileSync(path, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
  return { has: m => s.includes(m), rep(a, b) { if (s.split(a).length !== 2) throw new Error("not found exactly once in " + path + ": " + a.slice(0, 70)); s = s.replace(a, () => b); },
    sub(re, b) { if (!re.test(s)) throw new Error("not found in " + path + ": " + re); s = s.replace(re, b); }, save() { fs.writeFileSync(path, crlf ? s.replace(/\n/g, "\r\n") : s); } };
}
const g = file("server/local-server/rugs-mail.bundle.mjs"), e = file(".tmp/email.html");
if (g.has("__box63")) { console.log("already done"); process.exit(0); }

/* 63: a mailbox that could not be listed shows as a problem, and keeps the time of its last real success */
g.rep("async function syncBox(box, t0, force = false, budget = 25) {\n", "async function syncBox(box, t0, force = false, budget = 25) {\n  (syncBox.tried || (syncBox.tried = /* @__PURE__ */ new Map())).set(box, Date.now());   /* __box63: last attempt, so a failing box still takes its turn */\n");
g.rep('back_s: back, last_sync: (/* @__PURE__ */ new Date()).toISOString(), status:', 'back_s: back, ...stalled ? {} : { last_sync: (/* @__PURE__ */ new Date()).toISOString() }, status:');
g.rep("const order = (await depts()).sort((x, y) => (ls.get(x.mailbox) || 0) - (ls.get(y.mailbox) || 0));", "const turn = (m) => Math.max(ls.get(m) || 0, syncBox.tried?.get(m) || 0);\n  const order = (await depts()).sort((x, y) => turn(x.mailbox) - turn(y.mailbox));");
g.rep("            out.push(await syncBox(d.mailbox, t0, !!p.force));\n          } catch (e) {\n", '            out.push(await syncBox(d.mailbox, t0, !!p.force));\n          } catch (e) {\n            await sb.from("rm_mailboxes").upsert({ mailbox: d.mailbox, status: "error", note: String(e.message).slice(0, 300) }, { onConflict: "mailbox" });\n');
e.rep("const c=x.status==='live'?'var(--green)':x.status==='error'?'var(--red)':'var(--amber)',l=x.status==='live'?'Live':", "const bad=x.status==='error'||/could not list the latest mail/.test(x.note||''),old=!bad&&x.status==='live'&&(!x.last_sync||Date.now()-Date.parse(x.last_sync)>9e5),c=bad?'var(--red)':old?'var(--amber)':x.status==='live'?'var(--green)':'var(--amber)',l=bad?'Problem':old?'Not checked recently':x.status==='live'?'Live':");
e.rep("x.status==='error'?'Problem':'Waiting for first sync'", "'Waiting for first sync'");
e.rep("${l} · last sync ${x.last_sync", "${l} · ${bad?'last good check':'last sync'} ${x.last_sync");
e.rep("${x.status==='error'?' · '+esc(x.note||''):''}", "${bad?' · '+esc(x.note||''):''}");

/* 64: a mail Gmail refused and that is now older than the look-back is remembered apart (lost), tried every 6 hours, and shown */
g.rep("        rec.missing = miss.length;\n", "        /* __gap64 */\n        const again = !!was.retried_at && Date.now() - Date.parse(was.retried_at) > 6 * 36e5;\n        const gone = (Array.isArray(was.pending) ? was.pending : []).filter((id) => (Number(was.tries?.[id]) || 0) >= GAP_TRIES);\n        let lost = [...new Set([...Array.isArray(was.lost) ? was.lost : [], ...gone])].filter((id) => !listed.has(id));\n        if (lost.length) {\n          const got = await sb.from(\"rm_messages\").select(\"gmail_id\").eq(\"mailbox\", box).in(\"gmail_id\", lost);\n          const there = new Set((got.data || []).map((x) => x.gmail_id));\n          lost = lost.filter((id) => !there.has(id));\n        }\n        rec.missing = miss.length;\n        if (again) lost.forEach((id) => miss.push({ id }));\n");
g.rep("const ready = miss.filter((x) => seen.has(x.id) && (Number(tries[x.id]) || 0) < GAP_TRIES).slice(0, GAP_FIX_MAX);", "let ready = miss.filter((x) => again && (lost.includes(x.id) || seen.has(x.id)) || seen.has(x.id) && (Number(tries[x.id]) || 0) < GAP_TRIES).slice(0, GAP_FIX_MAX);");
g.rep("const left = miss.filter((x) => !done.has(x.id) && !done404.has(x.id));", "const left = miss.filter((x) => !done.has(x.id) && !done404.has(x.id) && !lost.includes(x.id));\n        rec.lost = lost.filter((id) => !done.has(id) && !done404.has(id)).slice(0, 500);");
g.rep("        rec.old_left = left.filter(", "        rec.retried_at = !rec.gave_up && !rec.lost.length ? null : again ? rec.checked_at : was.retried_at || rec.checked_at;\n        rec.old_left = left.filter(");
g.rep("        rec.tries = was.tries || {};\n", "        rec.tries = was.tries || {};\n        rec.lost = was.lost || [];\n        rec.retried_at = was.retried_at || null;\n");
e.rep("if(SRV.gap){const G=SRV.gap,gb=Object.entries(G.boxes||{}),bh=(G.behind||[]);\n", "if(SRV.gap){const G=SRV.gap,gb=Object.entries(G.boxes||{}),bh=(G.behind||[]);\n  /* __gap64 */const lo=r=>(r.lost||[]).length,gl=gb.reduce((n,[,r])=>n+(Number(r.left)||0)+lo(r),0),gu=gb.reduce((n,[,r])=>n+(Number(r.gave_up)||0)+lo(r),0),ge=gb.filter(([,r])=>r.error||r.skipped).map(([b])=>b);\n");
e.rep(`:(G.at?'<p class="lead" style="color:var(--good)">✓ All mailboxes match Gmail`, `:G.at&&(gl||gu||ge.length)?'<p class="lead" style="color:var(--bad);font-weight:700">⚠ Not everything is confirmed.'+(gl||gu?' '+Math.max(gl,gu)+' mail(s) still missing'+(gu?' ('+gu+' refused by Gmail, tried again every 6 hours)':'')+'.':'')+(ge.length?' Could not check: '+esc(ge.join(', '))+'.':'')+'</p>':(G.at?'<p class="lead" style="color:var(--good)">✓ All mailboxes match Gmail`);

/* 78: look again after taking the lock - the normal sync may have saved it meanwhile */
g.rep('if (ready.length && !locked) rec.note = "the normal sync was busy - fixing on the next check";\n', 'if (ready.length && !locked) rec.note = "the normal sync was busy - fixing on the next check";\n        if (ready.length && locked) {   /* __alert78 */\n          const got = await sb.from("rm_messages").select("gmail_id").eq("mailbox", box).in("gmail_id", ready.map((x) => x.id));\n          const there = new Set((got.data || []).map((x) => x.gmail_id));\n          there.forEach((id) => done404.add(id));\n          ready = ready.filter((x) => !there.has(x.id));\n        }\n');

/* 65: Send / Receive asks Gmail first */
e.rep("async function liveSync(){const r=await api('sync',{force:true});const err=r.find(x=>x.error);", "async function liveSync(){let r;try{r=await api('sync',{force:true})}catch(x){await loadList(false);throw x}/* __sr65 */const err=Array.isArray(r)&&r.find(x=>x.error);");
e.rep("{loadList(false).then(r=>{ensureLabels();return r&&r.newMail}).then(fin)", "{liveSync().then(fin)");

/* 67: one offline switch for every download */
e.rep("async function api(action,p={}){let r;", "async function api(action,p={}){/* __off67 */if(/^(list|more|find|thread|sync|attachment|img|inlineImg)$/.test(action)&&document.body.classList.contains('rz-offline'))throw new Error('Working offline - open Send / Receive and press Go online');let r;");
e.rep("async function poll(){if(polling||syncing||", "async function poll(){if(polling||syncing||document.body.classList.contains('rz-offline')||");

/* 68: count new mails by message ID, and keep the notice until the timer check shows it */
e.rep("lastList=r.now;if(r.history_days)", "const since68=Date.parse(lastList)||0;lastList=r.now;const q68=window.__new68=!full&&window.__new68||{n:0,ids:new Set()};/* __new68 */if(r.history_days)");
e.sub(/  const ins=x=>x\?x\.msgs\.filter\([^\n]*\n  if\(!full&&ins\(t\)>ins\(old\)\)newMail\+\+;\n/, () => "  if(!full){const had=new Set((old?old.msgs:[]).map(m=>m.gid)),known=old&&!old._cache;   /* 24 Nov 2026: a colleague's mail is mail we received */\n   const got=t.msgs.filter(m=>m.gid&&!had.has(m.gid)&&(typeof recvMsg==='function'?recvMsg(m,t):!m.ours)&&(known||m.at>=since68-12e4));\n   if(got.length){newMail+=got.length;q68.n+=got.length;q68.ids.add(id)}}\n");
e.rep("const{newMail,changed}=await loadList(!lastList);", "const{changed}=await loadList(!lastList);const q68=window.__new68||{n:0,ids:new Set()};");
e.rep("if(!changed)return true;/*__pollspeed*/", "if(!changed&&!q68.n)return true;/*__pollspeed*/");
e.sub(/  if\(newMail\)\{const fresh=S\.threads\.filter\(t=>\{if\(\(before\.get\(t\.id\)\|\|0\)>=t\.msgs\.length\)return false;[^\n]*\n/, () => "  if(q68.n){const newMail=q68.n,fresh=S.threads.filter(t=>q68.ids.has(t.id));q68.n=0;q68.ids=new Set();\n");

e.sub(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + APP + "'");
g.save(); e.save(); fs.writeFileSync("mail-version.txt", APP); fs.writeFileSync("server/local-server/version.txt", SRV); console.log("patched", APP, SRV);
