// 24 Dec 2026, bug 87: in Download all, a numbered name could collide with a real file and overwrite it.
// node server/mailapp-b64.js decode && node server/patch-zip-names-87.js && node server/mailapp-b64.js encode
const fs = require("fs"), F = ".tmp/email.html", B = "2026-12-24-3"; let s = fs.readFileSync(F, "utf8"); const crlf = s.includes("\r\n"); s = s.replace(/\r\n/g, "\n");
if (s.includes("__zip87")) { console.log("already done"); process.exit(0); }
const a = s.indexOf("            let nm = it.name || ('file' + i);\n"), z = s.indexOf("            zip.file(nm, r.b64 || '', { base64: true });", a); if (a < 0 || z < 0 || z - a > 500) throw new Error("not found");
s = s.slice(0, a) + `            /* __zip87: keep numbering until the name is free - capitals do not make it different on Windows */
            const base = it.name || ('file' + i), d = base.lastIndexOf('.'), stem = d > 0 ? base.slice(0, d) : base, ext = d > 0 ? base.slice(d) : '';
            let nm = base, k = 1;
            while (used[nm.toLowerCase()]) nm = stem + ' (' + (k++) + ')' + ext;
            used[nm.toLowerCase()] = 1;
` + s.slice(z);
s = s.replace(/const APP_BUILD='[^']+'/, "const APP_BUILD='" + B + "'");
fs.writeFileSync(F, crlf ? s.replace(/\n/g, "\r\n") : s); fs.writeFileSync("mail-version.txt", B); console.log("patched " + B);
