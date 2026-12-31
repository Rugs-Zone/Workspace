/* Bug #51 follow-up: a conversation that failed to save 5 times must not be forgotten.
   The period may move on, but the conversation is retried every 10 minutes until it saves.
   Runs the real server syncWindow() with a made-up Gmail and database. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail.bundle.mjs"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in bundle: " + a); return src.slice(i, j); };
const stored = new Set(), rebuilt = []; let dbDown = true, calls = 0;
const realNow = Date.now; let moved = false;
const sb = { from: (t) => { const q = { select: () => q, eq: () => q, in: () => q, then: r => r({ data: t === "rm_threads" ? rebuilt.map(x => ({ gmail_thread_id: x, last_msg_at: new Date(realNow() + 1e9).toISOString() })) : [...stored].map(gmail_id => ({ gmail_id, gmail_thread_id: "t" + gmail_id, sent_at: new Date(realNow()).toISOString(), direction: "in" })) }) }; return q; } };
const gmail = async (t, p) => { if (p.startsWith("messages?")) return { messages: moved ? [] : [{ id: "m1" }] }; const id = p.slice(9).split("?")[0]; return { id, threadId: "t" + id }; };
const fn = new Function("sb", "gmail", "saveMessage", "rebuildThread", "isOwn", "DEADLINE_MS", cut("async function syncWindow(", "async function historyDays(") + "return syncWindow;")(
  sb, gmail, async (b, m) => { stored.add(m.id); return { direction: "in" }; },
  async (b, tid) => { calls++; if (dbDown) throw new Error("database busy"); rebuilt.push(tid); }, () => false, 25000);
let clock = realNow(); Date.now = () => clock;
const run = () => fn("a@x.com", "t", 1, 2, 25, clock);
const seen = []; for (let i = 0; i < 5; i++) seen.push((await run()).complete);
ok("after 5 failed tries the period moves on", seen.join() === "false,false,false,false,true", seen.join());
moved = true; const before = calls; await run();
ok("not retried again within 10 minutes", calls === before, calls - before);
clock += 11 * 60e3; dbDown = true; const c2 = calls; await run();
ok("after 10 minutes it is tried again (still failing, still kept)", calls > c2 && rebuilt.length === 0, calls - c2);
clock += 11 * 60e3; dbDown = false; await run();
ok("when the database is back the conversation is saved", rebuilt.includes("tm1"), JSON.stringify(rebuilt));
const c3 = rebuilt.length; clock += 11 * 60e3; await run();
ok("once saved it is not retried again", rebuilt.length === c3, rebuilt.length - c3);
Date.now = realNow;
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
