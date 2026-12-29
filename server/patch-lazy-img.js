// 30 Dec 2026, speed item 4: pictures inside a mail are drawn lazily when the mail is shown (only web pictures that say their size,
// so the mail does not jump; only on screen - the stored mail used for Reply/Forward/Send is not touched).
// node server/mailapp-b64.js decode && node server/patch-lazy-img.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = process.argv[2] || "2026-12-30-1"; let s = fs.readFileSync(F, "utf8");
if (s.includes("__lazyimg")) { console.log("already done"); process.exit(0); }
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error("not found exactly once: " + a.slice(0, 80)); s = s.replace(a, () => b); };
const FN = String.raw`/* __lazyimg 30 Dec 2026: on screen only - a web picture that already says its width and height is loaded when it comes near the screen */
function lazyImgs(h){return String(h||'').replace(/<img\b[^>]*>/gi,t=>{if(/\bloading\s*=/i.test(t)||!/\bsrc\s*=\s*["']?https?:/i.test(t)||!/\bwidth\s*=\s*["']?\d/i.test(t)||!/\bheight\s*=\s*["']?\d/i.test(t))return t;return t.replace(/^<img\b/i,'<img loading="lazy" decoding="async"')})}
`;
rep("function picHTML(m,h){const BASE='<base target=\"_blank\">';\n", FN + "function picHTML(m,h){const BASE='<base target=\"_blank\">';h=lazyImgs(h);\n");
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
