import fs from "node:fs";
// 12 Dec 2026: unit test for the permanent missing-mail check (__gapcheck in rugs-mail.bundle.mjs) with fake Gmail + DB.
const src = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url),"utf8");
const code = src.slice(src.indexOf("/* __gapcheck:start"), src.indexOf("/* __gapcheck:end */"));
// fakes
const DB = { msgs: new Set(["a","b"]), settings: {}, mailboxes: [{mailbox:"x@r.com", last_sync:new Date().toISOString()}] };
let GM = ["a","b","c","d"]; let fail = new Set(["d"]); let saved=[], rebuilt=[], lock=true;
const q = (table) => { const st={table, f:{}}; const o={
  select(){return o}, eq(k,v){st.f[k]=v;return o}, in(k,v){st.in=v;return o},
  maybeSingle(){ return Promise.resolve({data: table==="rm_settings" ? (DB.settings[st.f.key]?{value:DB.settings[st.f.key]}:null):null}) },
  upsert(row){ DB.settings[row.key]=JSON.parse(JSON.stringify(row.value)); return Promise.resolve({}) },
  then(res){ if(table==="rm_mailboxes") return res({data:DB.mailboxes}); if(table==="rm_messages") return res({data:st.in.filter(i=>DB.msgs.has(i)).map(g=>({gmail_id:g}))}); return res({data:[]}) } }; return o; };
const sb = { from: q };
const gmail = async (tok, path) => { if (path.startsWith("messages?")) { globalThis.LASTQ = decodeURIComponent(path); } if (path.startsWith("messages?")) return { messages: GM.map(id=>({id, threadId:"t"+id})) }; const id=path.split("/")[1].split("?")[0]; if (fail.has(id)) throw new Error("Gmail 404"); return { id, threadId:"t"+id }; };
const saveMessage = async (box, m) => { DB.msgs.add(m.id); saved.push(m.id); return { direction:"in", from_email:"buyer@x.com" }; };
const rebuildThread = async (b,t)=>{ rebuilt.push(t) };
const takeLock = async()=>lock, freeLock=async()=>{};
const gToken = async()=>"tok", READ="r", isOwn=()=>false, depts=async()=>[{mailbox:"x@r.com"}];
const f = new Function("sb","gmail","saveMessage","rebuildThread","takeLock","freeLock","gToken","READ","isOwn","depts", code + "; return gapCheck;")(sb,gmail,saveMessage,rebuildThread,takeLock,freeLock,gToken,READ,isOwn,depts);
const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m); if(!c) process.exitCode=1};
let r = await f(Date.now()); let s=DB.settings.gap_check.boxes["x@r.com"];
ok(s.missing===2 && s.fixed===0 && !s.behind, "1st check: 2 missing, none fetched yet (grace), not behind");
r = await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(saved.join()==="c" && s.fixed===1 && rebuilt.includes("tc"), "2nd check: c fetched + thread rebuilt");
ok(s.fixed_ids.join()==="c", "the fetched mail is named for the alert (fixed_ids)");
ok(s.behind && s.old_left===1, "d refused -> mailbox behind");
await f(Date.now()); await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(s.gave_up===1 && !s.behind, "d given up after 3 tries, no longer a warning: "+JSON.stringify(s.tries));
const before=saved.length; await f(Date.now()); ok(saved.length===before, "no more Gmail fetches for a given-up mail");
fail.clear(); GM=["a","b","c"]; await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(!s.behind && s.missing===0, "all match -> OK");
ok(s.fixed_today===1 && s.fixed_total===1, "fixed today counted");
DB.mailboxes[0].last_sync=new Date(Date.now()-20*60000).toISOString(); await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(s.behind && s.sync_stale, "sync stopped 20 min -> behind");
DB.mailboxes[0].last_sync=new Date().toISOString(); GM=["a","b","c","e"]; lock=false; await f(Date.now()); await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(!saved.includes("e") && /busy/.test(s.note||""), "lock busy -> waits, no fetch");
lock=true; await f(Date.now()); ok(saved.includes("e"), "lock free -> e fetched");

// 14 Dec 2026: look-back after the server was off
const afterH = () => Math.round((Date.now()/1e3 - Number((globalThis.LASTQ.match(/after:(\d+)/)||[])[1])) / 3600);
await f(Date.now()); ok(afterH() === 24, "normal round looks back 24 h (got " + afterH() + ")");
DB.settings.gap_check.boxes["x@r.com"].ok_at = new Date(Date.now() - 50*3600e3).toISOString();
await f(Date.now()); s=DB.settings.gap_check.boxes["x@r.com"];
ok(afterH() === 74 && s.hours === 74, "server off 50 h -> looks back 74 h (got " + afterH() + ")");
await f(Date.now()); ok(afterH() === 24, "next round back to 24 h");
DB.settings.gap_check.boxes["x@r.com"].ok_at = new Date(Date.now() - 20*24*3600e3).toISOString();
await f(Date.now()); ok(afterH() === 168, "off 20 days -> capped at 7 days (got " + afterH() + ")");
