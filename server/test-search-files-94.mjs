/* Bug #94: search results must carry the whole file list with full names (BUNDLE_FILE=... tests another copy). */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + why)); };
const src = fs.readFileSync(process.env.BUNDLE_FILE || path.join(here, "local-server/rugs-mail-list.bundle.mjs"), "utf8");
const i = src.indexOf("const RZ_PACK = `"), pack = src.slice(i, src.indexOf("`;", i + 20));
const lim = +(pack.match(/limit (\d+)\) z/) || [])[1] || 1e9;
ok("all files of a mail are listed (not only 12)", lim >= 100, lim);
ok("attachment names are not shortened (a short name cannot be opened)", !/left\(a->>'name'/.test(pack), "names cut");
ok("Drive file names are not shortened", !/left\(f->>'name'/.test(pack), "names cut");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
