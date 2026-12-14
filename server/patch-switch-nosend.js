/* patch-switch-nosend.js - 14 Dec 2026 (12 Dec audit S6, last part): in a Switch ID session only an ADMIN who switched in
 * may send. Anyone else (a manager or lead with the switch right) can read and sort as that person but gets
 * "Go back to your own ID to send". The refusal is logged like every switched send. Safe to run twice. */
const fs = require("fs"), path = require("path");
const F = path.join(__dirname, "local-server", "rugs-mail.bundle.mjs");
let h = fs.readFileSync(F, "utf8");
if (h.includes("__s6nosend")) { console.log("patch-switch-nosend: already applied"); process.exit(0); }
const a = `      if (u._switched) {
        /* __sec13 (audit S6): a mail sent through Switch ID is written down: who sent it as whom */
        try {
          const { data: sw } = await sb.from("rm_users").select("name").eq("id", u._switched).maybeSingle();`;
if (h.split(a).length !== 2) throw new Error("send block not found once");
h = h.replace(a, () => `      if (u._switched) {
        /* __s6nosend 14 Dec 2026 (audit S6): only an Admin who switched in may send as somebody else */
        let swr = null; try { swr = (await sb.from("rm_users").select("name,role").eq("id", u._switched).maybeSingle()).data; } catch (e) { console.log("switch-send role check failed", e.message); }
        if (!swr || swr.role !== "Admin") {
          try { await log(p.mailbox || null, p.threadId || null, u._switched, "admin", "Switch ID: " + (swr?.name || u._switched) + " tried to send as " + u.name + " - refused (only an admin may send in Switch ID)"); } catch (e) { console.log("switch-send log failed", e.message); }
          throw new E("You are using " + u.name + "'s ID. Sending is not allowed in Switch ID - go back to your own ID to send.", 403);
        }
        /* __sec13 (audit S6): a mail sent through Switch ID is written down: who sent it as whom */
        try {
          const { data: sw } = await sb.from("rm_users").select("name").eq("id", u._switched).maybeSingle();`);
fs.writeFileSync(F, h); console.log("patch-switch-nosend: applied");
