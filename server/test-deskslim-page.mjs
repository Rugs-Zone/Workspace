import { createRequire } from "node:module"; const require = createRequire(import.meta.url);
const { chromium } = require("/opt/npm-tools/node_modules/playwright");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
const out = [];
for (const desk of [true, false]) {
  const p = await b.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e)));
  await p.addInitScript(d => { if (d) window.rzDesktop = { version: 1, log() {}, ask() {}, unread() {}, theme() {} };
    window.__sent = []; const of = window.fetch; window.fetch = async (u, o) => { if (String(u).includes("rugserp.com/rugs-mail")) { const bd = JSON.parse(o.body); window.__sent.push(bd);
      const msgs = [{ mailbox: "tp@x", gmail_id: "m1", gmail_thread_id: "t1", [bd.attKey === "att" ? "att" : "attachments"]: [{ name: "a.pdf", size: 5 }] }];
      return new Response(JSON.stringify(bd.action === "list" ? { threads: [], messages: msgs } : { ok: true }), { status: 200 }); } return of(u, o); }; }, desk);
  await p.goto("file:///home/claude/workspace/mail-app.html"); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => { TOKEN = "TK"; window.__rzAuthOk = true; const j = await api("list"); return { sentAtt: window.__sent.at(-1).attKey || null, att: (j.messages[0].attachments || [])[0]?.name, raw: "att" in j.messages[0] }; });
  out.push((desk ? "desktop" : "browser") + " " + JSON.stringify(r) + " errors:" + errs.length);
  await p.close();
}
await b.close(); console.log(out.join("\n"));
