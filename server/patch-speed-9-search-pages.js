/* 25 Dec 2026 - Codex #142 (server: a page past the 5,000 cap repeated the same page for ever), #143 (page: an older search
   answer overwrote a newer one), #144 (page: a failed "Show more" lost its place). */
const fs = require('fs');
{ const f = 'server/local-server/rugs-mail-list.bundle.mjs'; let s = fs.readFileSync(f, 'utf8'); const CR = s.includes('\r\n'); if (CR) s = s.split('\r\n').join('\n');
  if (!s.includes('__speed9')) {
    const a = "  const off = Math.min(Math.max(Number(offset) || 0, 0), 5000);\n";
    if (!s.includes(a)) throw new Error('server anchor');
    s = s.replace(a, () => "  /* __speed9 (Codex #142): past the 5,000 cap there is nothing more; before, every page after it repeated page 5,000 with more = true */\n  if (Number(offset) > 5000) return { threads: [], messages: [], activity: [], more: false, offset: Number(offset), limit: lim, capped: true };\n" + a);
    fs.writeFileSync(f, CR ? s.split('\n').join('\r\n') : s); console.log('server patched');
  } else console.log('server already patched'); }
{ const f = '.tmp/email.html'; let s = fs.readFileSync(f, 'utf8'); const CR = s.includes('\r\n'); if (CR) s = s.split('\r\n').join('\n');
  if (!s.includes('__speed9')) {
    const a = "  api('find', { q, f, limit: 500, offset: off }).then(r => {\n    if (($('#q') ? $('#q').value : '').trim() !== q) return;              /* they typed on */\n";
    const b = "    FND = { q, ids: FND.ids, busy: false, err: e.message || 'Search failed', text: true, at: Date.now(), n: 0, ms: 0, more: false, off };\n";
    const c = "serverFind = function (raw, again, offset) {\n";
    [a, b, c].forEach(x => { if (s.split(x).length !== 2) throw new Error('page anchor ' + x.slice(0, 50)); });
    s = s.replace(c, () => "var FSEQ = {};/* __speed9: newest request per search text + page */\n" + c);
    s = s.replace(a, () => "  const sk = q + '|' + off, mySeq = FSEQ[sk] = (FSEQ[sk] || 0) + 1;\n  api('find', { q, f, limit: 500, offset: off }).then(r => {\n    if (($('#q') ? $('#q').value : '').trim() !== q) return;              /* they typed on */\n    if (FSEQ[sk] !== mySeq) return;                                        /* a newer answer for this page is on its way or already here */\n");
    /* a failed later page keeps its place: Show more stays on screen and asks for the SAME page again */
    s = s.replace(b, () => "    if (FSEQ[sk] !== mySeq) return;\n    FND = { q, ids: FND.ids, busy: false, err: off ? '' : (e.message || 'Search failed'), text: true, at: Date.now(), n: 0, ms: 0, more: !!off, off: Math.max(0, off - 500) };\n    if (off) toast('Could not get the next results - press Show more again');\n");
    fs.writeFileSync(f, CR ? s.split('\n').join('\r\n') : s); console.log('page patched');
  } else console.log('page already patched'); }
