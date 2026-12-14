// 14 Dec 2026: unit test for the server attachment cache (__attcache in rugs-mail.bundle.mjs).
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import * as __afs from "node:fs/promises"; import * as __apath from "node:path"; import * as __aos from "node:os"; import * as __acr from "node:crypto";
const src = fs.readFileSync(new URL("./local-server/rugs-mail.bundle.mjs", import.meta.url), "utf8");
const code = src.slice(src.indexOf("/* __attcache"), src.indexOf("/* __gapcheck:start"));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "attc-"));
process.env.ATT_CACHE_DIR = dir; process.env.ATT_CACHE_MB = "1";
const C = new Function("__afs", "__apath", "__aos", "__acr", code + "; return {attKey, attGet, attPut, attPrune};")(__afs, __apath, __aos, __acr);
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const k1 = C.attKey("TeamPulse@r.com", "g1", "PO.pdf", 1000), k2 = C.attKey("teampulse@r.com", "g1", "PO.pdf", 1000);
ok(k1 === k2, "same file, same key (mailbox case ignored)");
ok(k1 !== C.attKey("teampulse@r.com", "g1", "PO.pdf", 2000), "same name, other size = other file");
ok(await C.attGet(k1) === null, "nothing cached yet");
await C.attPut(k1, { name: "PO.pdf", mime: "application/pdf", b64: "QUJD" });
const g = await C.attGet(k1); ok(g && g.b64 === "QUJD" && g.name === "PO.pdf", "second open comes from the PC copy");
await C.attPut("bad", { name: "x", b64: "" }); ok(!fs.existsSync(path.join(dir, "bad.json")), "an empty file is never cached");
fs.writeFileSync(path.join(dir, "broken.json"), "{cut off"); ok(await C.attGet("broken") === null, "a damaged copy is ignored (Gmail is asked)");
const big = "A".repeat(400000);
for (let i = 0; i < 5; i++) { await C.attPut("f" + i, { name: "f" + i, mime: "x", b64: big }); const t = new Date(Date.now() - (10 - i) * 60000); fs.utimesSync(path.join(dir, "f" + i + ".json"), t, t); }
await C.attPrune();
const left = fs.readdirSync(dir).filter((n) => /^f\d\.json$/.test(n)).sort();
ok(left.length < 5 && left.includes("f4.json") && !left.includes("f0.json"), "over the size limit the oldest go first: " + left.join(","));
process.env.ATT_CACHE_OFF = "1"; ok(await C.attGet(k1) === null, "ATT_CACHE_OFF=1 switches it off");
fs.rmSync(dir, { recursive: true, force: true });
console.log(fail ? fail + " FAILED" : "ALL PASS"); process.exitCode = fail ? 1 : 0;
