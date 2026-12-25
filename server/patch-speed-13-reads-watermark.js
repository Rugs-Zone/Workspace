/* 25 Dec 2026 - Codex #145: myReads answered "now" taken AFTER the query, so a mark saved from a second PC in between was
   never asked for again. The time is now taken BEFORE the query, minus 3 s of overlap (marks are idempotent). */
const fs = require('fs'); const f = 'server/local-server/server.mjs';
let s = fs.readFileSync(f, 'utf8'); const CR = s.includes('\r\n'); if (CR) s = s.split('\r\n').join('\n');
if (s.includes('__speed13')) { console.log('already patched'); process.exit(0); }
const a = "      const since = Number(pj.since) || 0;\n      const r = await pool.query(`select mailbox, tid, (extract(epoch from at) * 1000)::bigint at, u from public.rm_reads";
const b = "rs.writeHead(200, hh); return rs.end(JSON.stringify({ ok: true, now: Date.now(), rows: r.rows.map((x) => ({ m: x.mailbox, t: x.tid, at: Number(x.at), u: x.u })) }));";
if (s.split(a).length !== 2 || s.split(b).length !== 2) throw new Error('anchor');
s = s.replace(a, () => "      const since = Number(pj.since) || 0;\n      const wm13 = Date.now() - 3000;   /* __speed13: taken before the query, with overlap */\n      const r = await pool.query(`select mailbox, tid, (extract(epoch from at) * 1000)::bigint at, u from public.rm_reads");
s = s.replace(b, () => b.replace("now: Date.now()", "now: wm13"));
fs.writeFileSync(f, CR ? s.split('\n').join('\r\n') : s); console.log('patched');
