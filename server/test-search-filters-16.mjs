/* test-search-filters-16.mjs - 23 Dec 2026, bug 16: from:, to: and subject: must hold in EVERY branch of the server search,
   also the one that looks inside the mail text. Real search function, stand-in database. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ck = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS  " : "FAIL  ") + n); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail-list.bundle.mjs"), "utf8").replace(/\r\n/g, "\n");
const body = src.slice(src.indexOf("const RZ_T_COLS"), src.indexOf("// __rzfind:end"));
let seen; const pool = { connect: async () => ({ release() {}, query: async (sql, vals) => { if (/^set /.test(sql)) return {}; seen = { sql, vals }; return { rows: [{ j: {} }] }; } }) };
await new Function("pool", body + "return rzFind;")(pool)(["b@x.com"], ["invoice"], 200, true, null, { from: "anna", to: "jatin", subject: "PO 7" }, 0, []);
const { sql, vals } = seen, parts = sql.split(" union "), deep = parts[2] || "";
/* does this branch compare a column with a parameter that holds this value? */
const has = (part, col, v) => [...part.matchAll(/ilike \$(\d+)/g)].some(m => vals[m[1] - 1] === v && part.slice(Math.max(0, m.index - 110), m.index).includes(col));
ck("three search branches", parts.length === 3);
ck("mail-text branch: the sender must match from:", has(deep, "m3.from_email", "%anna%"));
ck("mail-text branch: the receiver must match to:", has(deep, "m3.to_text", "%jatin%"));
ck("mail-text branch: the subject must match subject:", has(deep, "m3.subject", "%po 7%"));
ck("the other branches still filter", has(parts[0], "th2.counterpart_email", "%anna%") && has(parts[1], "m2.from_email", "%anna%"));
console.log(`${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
