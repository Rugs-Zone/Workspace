// 23 Dec 2026, bug 46: the Scheduled list took the 100 LATEST send times, so the mail due next could fall off.
// Now: everything still waiting, earliest first, then the latest 100 finished ones. node server/patch-sched-list-46.js
const fs = require("fs"), G = "server/local-server/rugs-mail.bundle.mjs"; let s = fs.readFileSync(G, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.includes("__list46")) { console.log("already done"); process.exit(0); }
const a = '      const { data } = await sb.from("rm_scheduled").select("id,mailbox,send_at,status,error,created_at,sent_at,payload->>to,payload->>subject").eq("user_id", u.id).order("send_at", { ascending: false }).limit(100);\n      return { items: data || [] };\n';
if (s.split(a).length !== 2) throw new Error("not found");
s = s.replace(a, () => '      /* __list46: all that is still to go, earliest first; then the latest finished */\n      const list = (states, ascending, n) => sb.from("rm_scheduled").select("id,mailbox,send_at,status,error,created_at,sent_at,payload->>to,payload->>subject").eq("user_id", u.id).in("status", states).order("send_at", { ascending }).limit(n);\n      const [todo, past] = await Promise.all([list(["waiting", "sending"], true, 500), list(["sent", "failed", "cancelled"], false, 100)]);\n      return { items: [...dbUp(todo).data || [], ...dbUp(past).data || []] };\n');
fs.writeFileSync(G, crlf ? s.replace(/\n/g, "\r\n") : s); fs.writeFileSync("server/local-server/version.txt", "2026-12-23-j"); console.log("patched server 2026-12-23-j");
