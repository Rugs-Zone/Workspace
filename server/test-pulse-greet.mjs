// R57 test (16 Dec: ids are TEXT like the real rm_users - int ids hid the '::int' crash): Team Pulse greeting + buyer history rule, run against a throwaway Postgres.
// Usage: node server/test-pulse-greet.mjs  (needs psql; PGHOST/PGPORT/PGUSER point at a scratch database)
import { readFileSync } from 'fs';
import { execFileSync } from 'child_process';
const src = readFileSync(new URL('./local-server/server.mjs', import.meta.url), 'utf8');
const m = src.match(/sql\("rm-pulse-greet", `([\s\S]*?)`\)\);/);
if (!m) { console.log('FAIL rule not found in server.mjs'); process.exit(1); }
const job = m[1].replace(/\\u2014/g, '-');
const m2 = src.match(/sql\("rm-buyer-memory", `([\s\S]*?)`\)\);/);
if (!m2) { console.log('FAIL memory job not found'); process.exit(1); }
const memJob = m2[1];
const psql = (q) => execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-tA', '-q'], { input: q, encoding: 'utf8' }).trim();

psql(`drop schema if exists public cascade; create schema public;
create table rm_departments(id int primary key, mailbox text, track_from timestamptz);
create table rm_users(id text primary key, name text, dept_id int, active bool default true, role text, on_leave bool default false);
create table rm_threads(mailbox text, gmail_thread_id text, owner_id text, status text, folder text, has_in bool default true,
  last_msg_at timestamptz, counterpart_email text, for_owner text, updated_at timestamptz);
create table rm_messages(mailbox text, gmail_thread_id text, direction text, body_text text, subject text, sent_at timestamptz, sent_by text, from_email text);
create table rm_settings(key text primary key, value jsonb, updated_at timestamptz);
create table rm_activity(mailbox text, gmail_thread_id text, user_id text, kind text, text text, at timestamptz default now());
create function rm_greet_name(t text) returns text language sql as $f$ select lower(substring(t from '^(?:Dear|Hi|Hello)\\s+([A-Za-z]+)')) $f$;
insert into rm_departments values (1,'teampulse@rugscreation.com',now()-interval '30 days'),(2,'teamalpha@rugscreation.com',now()-interval '30 days');
insert into rm_users values (1,'Jatin Munjal',1,true,'Member'),(2,'Ashish Deshwal',1,true,'Member'),(3,'Shubham Aneja',1,true,'Manager'),(4,'Imran',2,true,'Member');`);

const TP = 'teampulse@rugscreation.com';
let n = 0;
function hist(email, owner, count) { for (let i = 0; i < count; i++) psql(`insert into rm_threads values ('${TP}','h${++n}',${owner},'done','inbox',true,now()-interval '20 days','${email}')`); }
function mail(id, email, greet, owner = 'null', mins = 10, extra = '') {
  psql(`insert into rm_threads values ('${TP}','${id}',${owner},'${owner === 'null' ? 'new' : 'open'}','inbox',true,now()-interval '${mins} minutes','${email}');
  insert into rm_messages values ('${TP}','${id}','in','${greet}, please see attached','PO update',now()-interval '${mins} minutes',null,'${email}'); ${extra}`);
}
// history: acme.de is Jatin's (all 4), beta.nl is Ashish's (3), mixed.com is split
hist('a@acme.de', 1, 19); hist('b@acme.de', 1, 1); // 20 Jatin vs 1 Ashish (t4) = 95.2%
hist('x@beta.nl', 2, 3);
hist('p@mixed.com', 1, 2); hist('q@mixed.com', 2, 2);

mail('t1', 'new@acme.de', 'Dear team');                           // unowned, Jatin's buyer -> Jatin
mail('t2', 'z@acme.de', 'Dear Shubham', 3, 10, `insert into rm_activity values ('${TP}','t2',null,'assign','Auto-assigned to Shubham (name rule)');`); // auto Shubham -> Jatin
mail('t3', 'x@beta.nl', 'Dear Shubham', 3);                       // auto Shubham, Ashish's buyer -> Ashish
mail('t4', 'a@acme.de', 'Dear Ashish', 2);                        // greeting names Ashish -> stays Ashish
mail('t5', 'a@acme.de', 'Dear Shubham', 3, 10, `insert into rm_activity values ('${TP}','t5',3,'take','Shubham took it');`); // Shubham took it himself -> stays
mail('t6', 'p@mixed.com', 'Dear team');                           // split history -> stays unowned
mail('t7', 'new@acme.de', 'Dear team', 'null', 1);                // only 1 minute old -> waits
mail('t8', 'buyer@turnerbianca.com', 'Hello Shubham', 3);         // no history, buyer list -> Jatin
mail('t9', 'a@acme.de', 'Dear Shubham', 3, 10, `insert into rm_messages values ('${TP}','t9','out','ok','PO',now(),3,'teampulse@rugscreation.com');`); // Shubham replied -> stays
mail('t10', 'a@acme.de', 'Dear Ashok');                           // Ashok greeting -> left to R55 rule
psql(`insert into rm_threads values ('teamalpha@rugscreation.com','a1',null,'new','inbox',true,now()-interval '10 minutes','new@acme.de')`); // other team untouched

// admin pin: gammarugs.com pinned to Ashish although no history
psql(`insert into rm_settings values ('buyer_memory','{"pins":{"gamma.com":2}}',now())`);
mail('t11', 'k@gamma.com', 'Dear Shubham', 3);
psql(job); psql(job); // twice: second run must change nothing
// person decided: t2b - a real conversation Ashish took for acme (counts as a wrong prediction in the audit)
psql(`insert into rm_threads values ('${TP}','t2b',2,'open','inbox',true,now()-interval '1 day','c@acme.de');
  insert into rm_activity values ('${TP}','t2b',2,'take','Ashish took it',now()-interval '1 day');
  insert into rm_activity values ('${TP}','t3',3,'transfer','Shubham moved it back',now());`);
psql(memJob); psql(memJob);
const bm = JSON.parse(psql(`select value from rm_settings where key='buyer_memory'`));
console.log('memory:', JSON.stringify(bm.auto.slice(0,3)), 'audit:', JSON.stringify(bm.audit));

const own = (id) => psql(`select coalesce(owner_id::text,'none') from rm_threads where gmail_thread_id='${id}'`);
const checks = [
  ['Dear team, Jatin\'s buyer -> Jatin', own('t1') === '1'],
  ['Dear Shubham (auto), Jatin\'s buyer -> Jatin', own('t2') === '1'],
  ['Dear Shubham (auto), Ashish\'s buyer -> Ashish', own('t3') === '2'],
  ['Dear Ashish stays Ashish', own('t4') === '2'],
  ['Shubham took it himself -> stays Shubham', own('t5') === '3'],
  ['split buyer -> stays in Needs owner', own('t6') === 'none'],
  ['mail under 3 min old waits for other rules', own('t7') === 'none'],
  ['no history -> buyer list (Turner Bianca -> Jatin)', own('t8') === '1'],
  ['Shubham replied -> buyer\'s person (Jatin) owns it', own('t9') === '1'],
  ['Dear Ashok left to the R55 rule', own('t10') === 'none'],
  ['Team Alpha untouched', psql(`select coalesce(owner_id::text,'none') from rm_threads where gmail_thread_id='a1'`) === 'none'],
  ['admin pin wins (gamma.com -> Ashish)', own('t11') === '2'],
  ['one trail line per moved mail (run twice)', psql(`select count(*) from rm_activity where text like '%R57%'`) === '6'],
  ['trail says Shubham still sees it', psql(`select count(*) from rm_activity where text like '%Shubham still sees it%'`) === '6'],
  ['memory: beta.nl -> Ashish (4 of 4)', !!bm.auto.find(x => x.dom === 'beta.nl' && x.who.startsWith('Ashish') && x.ok)],
  ['memory: acme.de drops under 95% once Ashish took 2 (23/25)', !!bm.auto.find(x => x.dom === 'acme.de' && x.n === 23 && x.tot === 25 && !x.ok)],
  ['memory: mixed.com not given (50/50)', !!bm.auto.find(x => x.dom === 'mixed.com' && !x.ok)],
  ['memory keeps the admin pins', bm.pins && bm.pins['gamma.com'] === 2],
  ['audit: rule gave 6, 1 moved by a person (t3)', bm.audit.given === 6 && bm.audit.kept === 5],
  ['audit: back-test counts the person-decided mail', bm.audit.tested >= 2 && bm.audit.covered >= 1],
  ['audit: Ashish taking an acme mail shows as a wrong pick', bm.audit.wrong.some(w => w.thread === 't2b')],
];
let f = 0; for (const [nm, ok] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + nm); if (!ok) f++; }
console.log(`${checks.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0);
