/* patch-csp-s15.js - 14 Dec 2026 (12 Dec audit S15): the page may run scripts only from our own site.
 * The file viewers (PDF, Excel, Word, PowerPoint, zip) have been served from /vendor/ since 4 Dec; the internet (CDN) copies
 * were only a back-up. They are now removed, and the page's security rule gets script-src 'self' (+ the app's own inline
 * code) and worker-src 'self' blob:, so a script from any other site is refused by the browser. Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__csp15")) { console.log("patch-csp-s15: already applied"); process.exit(0); }
const rep = (a, b) => { if (h.split(a).length !== 2) throw new Error("not found once: " + a.slice(0, 60)); h = h.replace(a, () => b); };
rep(` https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://fonts.googleapis.com`, ` https://fonts.googleapis.com`);
rep(`object-src 'none'; base-uri 'self'; form-action 'self'">`, `object-src 'none'; base-uri 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:">`);
const m = h.match(/const CDNFB=\{[^}]*\};?/); if (!m) throw new Error("CDNFB not found");
h = h.replace(m[0], () => "const CDNFB={};/* __csp15 14 Dec 2026 (audit S15): no internet back-up copies - viewers load only from /vendor/ */" + (m[0].endsWith(";") ? "" : ";"));
rep("L.GlobalWorkerOptions.workerSrc=(/^https:/.test(String(src))?PDFJS_CDN:PDFJS)+'pdf.worker.min.js'", "L.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'");
fs.writeFileSync(F, h); console.log("patch-csp-s15: applied");
