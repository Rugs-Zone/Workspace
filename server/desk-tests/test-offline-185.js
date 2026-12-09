const off = require(process.env.DESK_SRC ? process.env.DESK_SRC + '/offline.js' : '/home/claude/rea/offline.js'), fs = require('fs'), os = require('os'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rz')); let busyFlag = false, inFlight = 0, maxIn = 0, order = [], netDown = false, picHits = 0;
const DAYm = 86400000, now = Date.now();
const threads = [], messages = [];
for (let i = 0; i < 40; i++) { const at = new Date(now - (i < 3 ? i * 3600e3 : (5 + i) * DAYm)).toISOString(); threads.push({ mailbox: 'tp@x', gmail_thread_id: 't' + i, last_msg_at: at });
  messages.push({ mailbox: 'tp@x', gmail_id: 'm' + i, gmail_thread_id: 't' + i, attachments: i % 4 ? [] : [{ name: 'f' + i + '.pdf', size: 200000 }] }); }
const net = async r => {
  const u = new URL(r.url);
  if (u.host === 'pics.example.com') { if (netDown) throw new Error('ERR_INTERNET_DISCONNECTED'); picHits++; return new Response(Buffer.alloc(3000, 1), { headers: { 'content-type': 'image/png' } }); }
  const p = JSON.parse(await r.text());
  if (p.action === 'login' || p.action === 'boot') return new Response(JSON.stringify({ me: { id: 'u1' }, token: 'TK' }));
  if (p.action === 'list') return new Response(JSON.stringify({ threads, messages, activity: [] }));
  inFlight++; maxIn = Math.max(maxIn, inFlight); order.push(p.threadId || p.name); await new Promise(o => setTimeout(o, 30)); inFlight--;
  return new Response(JSON.stringify({ ok: 1, body: 'x'.repeat(p.action === 'attachment' ? 200000 : 50000) }));
};
const S = off({ dir, apiHost: 'api.x', siteHost: 'site.x', net, busy: () => busyFlag, lock: require(process.env.DESK_SRC ? process.env.DESK_SRC + '/seal.js' : '/home/claude/rea/seal.js').seal(require('crypto').randomBytes(32)) });
const call = b => S.handle(new Request('https://api.x/rugs-mail', { method: 'POST', body: JSON.stringify(b) }));
const ok = (n, c, why = '') => console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' - ' + why));
(async () => {
  await (await call({ action: 'login' })).text();
  await (await call({ action: 'list', token: 'TK' })).text();
  await new Promise(o => setTimeout(o, 150));
  const p1 = S.progress();
  ok('progress has count, MB and total MB', p1 && p1.total > 40 && p1.mbTotal > 1 && p1.mbDone >= 0, JSON.stringify(p1));
  ok('newest mail saved first (t0 first)', order[0] === 't0', order.slice(0, 5).join(','));
  await new Promise(o => setTimeout(o, 3000));
  ok('recent (last 2 days) before old', ['t0', 't1', 't2'].every(x => order.indexOf(x) > -1 && order.indexOf(x) < order.indexOf('t10')), order.slice(0, 8).join(','));
  ok('4 at a time when PC is idle', maxIn === 4, 'max ' + maxIn);
  ok('everything saved', S.progress() === null, JSON.stringify(S.progress()));
  // busy: 1 at a time, but never stops
  await new Promise(o => setTimeout(o, 20)); threads.forEach((t, i) => t.last_msg_at = new Date(Date.now() + 1000).toISOString()); busyFlag = true; maxIn = 0; order = [];
  await (await call({ action: 'list', token: 'TK' })).text(); await new Promise(o => setTimeout(o, 2500));
  ok('while working: 1 at a time', maxIn === 1, 'max ' + maxIn);
  ok('while working: it keeps going (not paused)', order.length >= 3, 'saved ' + order.length);
  const p2 = S.progress(); ok('while working: progress says time left', p2 && p2.minutes != null && p2.working, JSON.stringify(p2));
  busyFlag = false; await new Promise(o => setTimeout(o, 4000)); ok('back to idle finishes', S.progress() === null, JSON.stringify(S.progress()));
  // new mail while old mail is saving goes first
  threads.forEach((t, i) => t.last_msg_at = new Date(Date.now() + 2000 - i * 1000 * 60 * 60 * 24 * 5).toISOString()); order = [];
  await (await call({ action: 'list', token: 'TK' })).text(); await new Promise(o => setTimeout(o, 40));
  threads.push({ mailbox: 'tp@x', gmail_thread_id: 'NEW', last_msg_at: new Date().toISOString() });
  await (await call({ action: 'list', since: 1, token: 'TK' })).text(); await new Promise(o => setTimeout(o, 300));
  ok('a new mail jumps ahead of old mail', order.indexOf('NEW') > -1 && order.indexOf('NEW') < 12, 'at ' + order.indexOf('NEW') + ' of ' + order.length);
  await new Promise(o => setTimeout(o, 3000));
  // pictures
  const img = u => S.handle(new Request(u, { headers: { accept: 'image/avif,image/webp,image/*,*/*;q=0.8' } }));
  const a = await img('https://pics.example.com/logo.png'); ok('picture loads online', a.status === 200 && (await a.arrayBuffer()).byteLength === 3000);
  netDown = true; const b = await img('https://pics.example.com/logo.png'); ok('picture still shows with net down', b.status === 200 && (await b.arrayBuffer()).byteLength === 3000);
  const f = fs.readdirSync(path.join(dir, '_img')).find(n => !n.endsWith('.type')); ok('saved picture is locked (not plain on disk)', !fs.readFileSync(path.join(dir, '_img', f)).equals(Buffer.alloc(3000, 1)));
  let c = null; try { c = await img('https://pics.example.com/never-seen.png'); } catch (e) { c = 'threw'; } ok('unseen picture with net down fails normally', c === 'threw');
  await (await call({ action: 'logout', token: 'TK' })).text().catch(() => '');
  ok('sign-out removes saved pictures', !fs.existsSync(path.join(dir, '_img')));
  process.exit(0);
})().catch(e => { console.log('FAIL crashed', e); process.exit(1); });
