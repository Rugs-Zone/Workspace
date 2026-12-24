/* test-video-close-105.mjs - 24 Dec 2026, bug 105: closing a video or sound preview must give its memory back. */
import { boot, ck, done } from "./app-harness.mjs";
const { browser, page, errs } = await boot(process.argv[2]);
const r = await page.evaluate(async () => {
  const wait = ms => new Promise(z => setTimeout(z, ms)), live = new Set(), mk0 = URL.createObjectURL.bind(URL), rv = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = b => { const u = mk0(b); live.add(u); return u; }; URL.revokeObjectURL = u => { live.delete(u); rv(u); };
  const out = {};
  for (const [k, type, how] of [["video", "video/mp4", "button"], ["audio", "audio/mpeg", "escape"]]) {
    cfView(new File([new Uint8Array(1000)], "a." + (k === "video" ? "mp4" : "mp3"), { type })); await wait(300);
    const m = document.querySelector(".cfview " + k), src = m && m.src;
    if (how === "button") document.querySelector(".cfview [data-cfvx]").click(); else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wait(300);
    out[k] = { shown: !!src, closed: !document.querySelector(".cfview"), held: live.size, stopped: !!m && !m.getAttribute("src") };
  }
  return out;
});
ck("a video preview opens and closes", r.video.shown && r.video.closed, r.video);
ck("closing it releases everything it held", r.video.held === 0 && r.video.stopped, r.video);
ck("the same for sound, closed with Escape", r.audio.shown && r.audio.closed && r.audio.held === 0 && r.audio.stopped, r.audio);
ck("no page errors", !errs.length, errs); await browser.close(); done();
