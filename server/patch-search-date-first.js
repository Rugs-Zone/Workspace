/* patch-search-date-first.js - 30 Nov 2026
 *
 * Bug: "In search, Viney Beniwal searched a mail from Mudita and it came out LAST -
 *       October 2025 above today."
 *
 * Cause: search results were ordered "best match first" (subject hit, then sender, then
 * the mail text, then an attachment name), and the date only decided the order INSIDE one
 * of those groups - so an old mail with the name in its SUBJECT beat today's mail FROM
 * that person. The ordering itself lives in server/mail-search.view.js (marker __srchdate)
 * and is embedded by patch-search-rank.js; search is newest-first there now.
 *
 * This script does the other half, in the app: "Best match" becomes a choice in the
 * View menu, so the old order is still one click away, and the Order group below it
 * then reads Newest/Oldest first instead of A to Z.
 *
 * Run:  node server/mailapp-b64.js decode
 *       node server/patch-search-rank.js
 *       node server/patch-search-date-first.js
 *       node server/mailapp-b64.js encode
 */
const fs = require("fs");
const path = require("path");
const f = path.join(__dirname, "..", ".tmp", "email.html");
let s = fs.readFileSync(f, "utf8");

const MARK = "__srchmatchmenu";
let changed = false;
if (s.indexOf(MARK) >= 0) {
  console.log("already done: the View menu already offers Best match");
} else {
  const find =
    " ['sort','Sort by',[['date','Date'],['from','From'],['subject','Subject'],['size','Size']]],\n" +
    " ['dir','Order',LV().sort==='date'||LV().sort==='size'?";
  if (s.indexOf(find) < 0) throw new Error("could not find the View menu's Sort by group");
  if (s.indexOf(find, s.indexOf(find) + find.length) >= 0) throw new Error("the View menu's Sort by group is there more than once");
  const rep =
    " /* __srchmatchmenu 30 Nov 2026: a search is newest-first now (see __srchdate). The old\n" +
    "    order - where the words hit decides, date only inside one group - is this choice. */\n" +
    " ['sort','Sort by',[['date','Date'],['from','From'],['subject','Subject'],['size','Size'],['match','Best match']]],\n" +
    " ['dir','Order',LV().sort==='date'||LV().sort==='size'||LV().sort==='match'?";
  s = s.replace(find, rep);
  changed = true;
  console.log("  View menu: Sort by gets Best match, and Order keeps Newest/Oldest first for it");
}

/* the build number is bumped only when this script really changed something, or when it
   is asked to (--bump) - so running the patch twice leaves the app identical. */
if (changed || process.argv.indexOf("--bump") >= 0) {
  const m = s.match(/APP_BUILD='(\d{4}-\d{2}-\d{2})-(\d+)'/);
  if (!m) throw new Error("APP_BUILD not found");
  const nb = m[1] === "2026-11-30" ? "2026-11-30-" + (+m[2] + 1) : "2026-11-30-1";
  s = s.replace(m[0], "APP_BUILD='" + nb + "'");
  fs.writeFileSync(path.join(__dirname, "..", "mail-version.txt"), nb);
  console.log("build " + nb);
} else console.log("build left alone (nothing changed)");
fs.writeFileSync(f, s);
