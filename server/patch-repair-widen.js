const fs=require('fs');const f='server/local-server/rugs-mail.bundle.mjs';let s=fs.readFileSync(f,'utf8');
if(s.includes('__repairwiden')){console.log('already');process.exit(0)}
const a='.eq("direction", "out").eq("body_text", "")';
const b='.eq("direction", "out").or("body_text.is.null,body_text.eq.")';
if(!s.includes(a))throw new Error('select not found');
s=s.replace(a,b);
const c='const todo = (data || []).filter((r) => !String(r.snippet || "").trim() && !REPAIR_TRIED.has(r.mailbox + "|" + r.gmail_id)).slice(0, 5);';
const d='/* __repairwiden */ const __now = Date.now(); const todo = (data || []).filter((r) => !(REPAIR_TRIED.get(r.mailbox + "|" + r.gmail_id) > __now - 6e5)).slice(0, 5);';
if(!s.includes(c))throw new Error('filter not found');
s=s.replace(c,d);
s=s.replace('var REPAIR_TRIED = /* @__PURE__ */ new Set();','var REPAIR_TRIED = /* @__PURE__ */ new Map();');
s=s.replace('REPAIR_TRIED.add(r.mailbox + "|" + r.gmail_id);','REPAIR_TRIED.set(r.mailbox + "|" + r.gmail_id, Date.now());');
const e='threads.set(r.mailbox + "|" + r.gmail_thread_id, r);\n    } catch (e) {\n    }';
if(!s.includes(e))throw new Error('catch not found');
s=s.replace(e,'threads.set(r.mailbox + "|" + r.gmail_thread_id, r);\n    } catch (e) {\n      console.log("[repair] failed", r.gmail_id, String(e && e.message || e).slice(0, 120));\n    }');
fs.writeFileSync(f,s);console.log('ok');
