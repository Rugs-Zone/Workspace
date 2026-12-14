/* patch-gemini-link.js - 14 Dec 2026 (owner's ask: use Gemini for search, without an API)
 * Gmail has Gemini built in for the company accounts. Next to "Also search inside attachments" the search results now
 * carry "Ask Gemini in Gmail": it opens the same search in Gmail for the mailbox on screen (or the person's own login),
 * where the Gemini panel can be asked about those mails. Nothing is sent to any AI from Rugs Email itself.
 * Usage: node server/patch-gemini-link.js [file]. Safe to run twice. */
const fs = require("fs");
const F = process.argv[2] || require("path").join(__dirname, "..", ".tmp", "email.html");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__gemlink")) { console.log("patch-gemini-link: already applied"); process.exit(0); }
const A = "const _rlX=renderList;\n";
const B = "🔎 Also search inside attachments &amp; all of Gmail</button></div>`)};";
if (h.split(A).length !== 2 || h.split(B).length !== 2) throw new Error("search footer not found once");
h = h.replace(A, "/*__gemlink*/function rzGemUrl(raw){let box='';try{if(view&&view.dept&&typeof mailOf==='function')box=mailOf(dept(view.dept))||''}catch(e){logErr(e)}"
  + "if(!box){try{box=(who(ME)||{}).login||''}catch(e){logErr(e)}}"
  + "return 'https://mail.google.com/mail/u/?authuser='+encodeURIComponent(box)+'#search/'+encodeURIComponent(String(raw||'').replace(/\\bcat:\\S+/g,'').trim())}\n" + A);
h = h.replace(B, "🔎 Also search inside attachments &amp; all of Gmail</button> <a class=\"btn\" data-gemlink target=\"_blank\" rel=\"noopener\" href=\"${esc(rzGemUrl(raw))}\" title=\"Opens this search in Gmail for this mailbox. Click the Gemini star at the top right of Gmail and ask about these mails. You must be signed in to that mailbox in this browser.\">✨ Ask Gemini in Gmail</a></div>`)};");
fs.writeFileSync(F, h);
console.log("patch-gemini-link: 'Ask Gemini in Gmail' added to search results");
