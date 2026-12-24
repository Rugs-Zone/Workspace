/* Bug #112: ZIP, video and sound preview the same from a file card as from the preview button. */
import { fileURLToPath } from "node:url"; import path from "node:path"; import fs from "node:fs";
const here = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0; const ok = (n, c, why) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : "  <- " + JSON.stringify(why))); };
const src = fs.readFileSync(process.env.V2_FILE || path.join(here, "../mail-v2.js"), "utf8").replace(/\r\n/g, "\n");
const i = src.indexOf("  function vwShow(items, i, opener) {"), head = src.slice(i, src.indexOf("    if (VW && VW.url)", i));
const open = (name, app) => { const got = []; let closed = false; const win = app ? { previewAtt: (...a) => got.push(a) } : {};
  let went = false; try { new Function("window", "vwClose", "items", "i", head.replace("function vwShow(items, i, opener) {", "") + "\n throw 'viewer';")(win, () => { closed = true; }, [{ box: "b", gid: "g", name, size: 5 }], 0); } catch (e) { went = e === "viewer"; if (!went) throw e; }
  return { got, own: went }; };
for (const n of ["x.zip", "film.MP4", "clip.mov", "a.mp3"]) { const r = new Function("return 0")() || open(n, true);
  ok(n + " opens in the app's viewer", !r.own && r.got.length === 1 && r.got[0].join() === "b,g," + n + ",0", r); }
ok("a PDF stays in the card viewer", open("p.pdf", true).own, "moved");
ok("without the app's viewer, nothing changes", open("x.zip", false).own, "moved");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
