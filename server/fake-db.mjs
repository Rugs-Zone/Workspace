/* fake-db.mjs - 29 Dec 2026. A small stand-in for the Supabase client used by the speed tests (not a test itself).
   It really filters, orders, ranges, updates and inserts, like the real thing does, and:
   - counts every awaited query as ONE call (stats.calls, stats.by["table.op"]),
   - cuts any plain read at 1000 rows (PostgREST does this too), so a batched read that forgets to page is caught,
   - can be told to fail: db.fail = (table, op, filters) => true.
   Not exported for the app. Used by test-speed-meta.mjs and test-speed-labels.mjs. */
export function fakeDb(tables) {
  const stats = { calls: 0, by: {} };
  const db = { tables, stats, fail: null };
  const project = (r, cols) => { if (!cols || cols === "*") return { ...r }; const o = {}; for (const c of cols.split(",").map(x => x.trim())) o[c] = r[c]; return o; };
  db.from = (t) => {
    tables[t] ||= [];
    let op = "select", val, cols = "*", filt = [], fobj = {}, single = false, rng = null, ord = [], retSel = false, count = false;
    const q = {
      select: (c, o) => { if (op === "select") { cols = c || "*"; if (o && o.head) count = "head"; } else retSel = true; return q; },
      eq: (k, v) => { fobj[k] = v; filt.push(r => r[k] === v); return q; },
      neq: (k, v) => { filt.push(r => r[k] !== v); return q; },
      in: (k, l) => { fobj[k] = l; filt.push(r => l.includes(r[k])); return q; },
      gt: (k, v) => { filt.push(r => r[k] > v); return q; },
      order: (k, o) => { ord.push([k, !(o && o.ascending === false)]); return q; },
      range: (a, b) => { rng = [a, b]; return q; },
      limit: (n) => { rng = [0, n - 1]; return q; },
      maybeSingle: () => { single = true; return q; },
      single: () => { single = true; return q; },
      update: (v) => { op = "update"; val = v; return q; },
      insert: (v) => { op = "insert"; val = v; return q; },
      then: (res, rej) => {
        stats.calls++; const key = t + "." + op; stats.by[key] = (stats.by[key] || 0) + 1;
        let out;
        if (db.fail && db.fail(t, op, fobj)) out = { data: null, error: { message: "database down" } };
        else {
          let rows = tables[t].filter(r => filt.every(f => f(r)));
          if (op === "update") { rows.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(val)))); out = { data: retSel ? rows.map(r => ({ ...r })) : null, error: null }; }
          else if (op === "insert") { for (const r of Array.isArray(val) ? val : [val]) tables[t].push({ ...r }); out = { data: null, error: null }; }
          else {
            for (const [k, asc] of ord.slice().reverse()) rows = rows.slice().sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (asc ? 1 : -1));
            if (rng) rows = rows.slice(rng[0], Math.min(rng[1] + 1, rng[0] + 1000)); else rows = rows.slice(0, 1000);
            rows = rows.map(r => project(r, cols));
            out = { data: single ? (rows[0] || null) : rows, error: null };
          }
        }
        return Promise.resolve(out).then(res, rej);
      },
    };
    return q;
  };
  return db;
}
