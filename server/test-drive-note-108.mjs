/* Bug #108: "copying to Drive" must not show for ever (node server/test-drive-note-108.mjs [app file]). */
import { boot, ck, done, ROOT } from "./app-harness.mjs"; import fs from "node:fs"; import path from "node:path";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(() => {
  const note = window.rzDriveNote || (() => "copying to Drive…");
  const row = (st) => ({ gmail_id: "g" + st, direction: "in", mailbox: "teampulse@rugscreation.com", from_email: "b@buyer.com", sent_at: "2026-12-24T10:00:00Z", drive_status: st, drive_files: [], attachments: [{ name: "PO.pdf", size: 9 }] });
  const m = (st) => mapRow({ mailbox: "teampulse@rugscreation.com", gmail_thread_id: "t1", dept_id: "tp", subject: "s", folder: "inbox", last_msg_at: "2026-12-24T10:00:00Z" }, [row(st)], [], null).msgs[0];
  return { wait: note(m(null), {}), err: note(m("error"), {}), done: note(m("done"), {}), linked: note(m("done"), { link: "l" }), none: note(m("none"), {}) };
});
ck("still waiting: says copying", /copying/.test(r.wait), r);
ck("failed: says so", /failed/.test(r.err), r);
ck("done but this file skipped: says not copied", /not copied/.test(r.done), r);
ck("copied, or nothing to copy: no note", r.linked === "" && r.none === "", r);
ck("the 2.0 file cards use it", /rzDriveNote/.test(fs.readFileSync(path.join(ROOT, "mail-v2.js"), "utf8")), "mail-v2.js");
ck("no page errors", !errs.length, errs); await browser.close(); done();
