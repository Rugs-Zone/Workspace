/* test-contacts-export.mjs - 15 Dec 2026: contactsExportJob against a real Postgres, Workspace upload faked. */
import fs from "node:fs"; import crypto from "node:crypto"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const pg = require(process.env.PG_MOD || "/tmp/pgt/node_modules/pg");
const src = fs.readFileSync(new URL("./local-server/server.mjs", import.meta.url), "utf8");
const pool = new pg.Pool({ connectionString: process.env.PGURL || "postgres://postgres:pw@127.0.0.1/tptest" });
let fail = 0; const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) fail++; };
const putSrc = src.slice(src.indexOf("async function put(c, key, value)"), src.indexOf("\n}\n", src.indexOf("async function put(c, key, value)")) + 3);
const a = src.indexOf("const CTEXPORT"), b = src.indexOf('if (process.env.ONETIME_OFF !== "1") setTimeout(() => contactsExportJob');
const got = []; const fakeFetch = async (u, o) => { const b = JSON.parse(o.body); if (!b.nonce || !/^[a-f0-9]{32}$/.test(b.nonce)) throw new Error("no nonce"); got.push(...b.rows); return { ok: true, text: async () => "" }; };
const job = new Function("pool", "log", "process", "fetch", "crypto", putSrc + src.slice(a, b) + "return () => contactsExportJob(CTEXPORT);")(pool, () => {}, { env: {} }, fakeFetch, crypto);
await pool.query(`create schema if not exists public; drop table if exists public.rm_messages, public.rm_threads, public.rm_users, public.rm_settings;
create table public.rm_settings (key text primary key, value jsonb, updated_at timestamptz default now());
create table public.rm_users (id text, name text);
create table public.rm_threads (mailbox text, gmail_thread_id text, owner_id text);
create table public.rm_messages (mailbox text, gmail_thread_id text, direction text, from_email text, from_name text, sent_at timestamptz);
insert into public.rm_users values ('my','Mayank');
insert into public.rm_threads values ('designer@rugscreation.com','t1','my');
insert into public.rm_messages values ('designer@rugscreation.com','t1','in','Robin@Buyer.com','Robin',now()-interval '2 days'),
 ('teampulse@rugscreation.com','t2','in','robin@buyer.com','Robin B',now()),
 ('designer@rugscreation.com','t1','in','jatin@rugscreation.com','Jatin',now()),
 ('designer@rugscreation.com','t1','out','robin@buyer.com','x',now()),
 ('designer@rugscreation.com','t3','in','no-reply@shop.com','Shop',now());`);
await job();
const r = got.find((x) => x.email === "robin@buyer.com");
ok("one row per address, case folded, both mailboxes", r && r.mails === 2 && r.mailboxes === "designer@rugscreation.com, teampulse@rugscreation.com");
ok("newest name kept, owner listed", r && r.name === "Robin B" && r.owners === "Mayank");
ok("colleagues left out", !got.some((x) => /rugscreation/.test(x.email)));
ok("automatic senders flagged", got.find((x) => x.email === "no-reply@shop.com").automatic === true && r.automatic === false);
ok("summary saved", /2 outside senders/.test((await pool.query("select value from public.rm_settings where key='job_contacts-export-2026-12-15'")).rows[0].value.summary));
await pool.query("drop table public.rm_messages, public.rm_threads, public.rm_users, public.rm_settings"); await pool.end();
console.log(fail ? fail + " FAILED" : "ALL PASS"); process.exit(fail ? 1 : 0);
