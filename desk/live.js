/* rugs-desk-live - Rugs Email DESKTOP live parts (desktop app 1.8.5 and newer).
   Loaded ONLY by the Windows app (main.js BOOT), never by the browser version. It runs in the mail page, with the same rights
   as mail-app.html. Put desktop-only page fixes here (look, buttons, small behaviour): they reach every PC with a normal push,
   no new app version and no restart - the page picks it up the next time it loads (the idle reload after mail-version.txt changes).
   The first line must stay exactly as it is: the app runs this file only if it starts with it.
   Keep it small. Main-process changes (saving mail, Outbox, PST, tray) still need a new app version. */
(function () {
  try {
    window.RZ_DESK_LIVE = '2026-12-09-1';
  } catch (e) { try { window.rzDesktop && window.rzDesktop.log('live.js: ' + (e && e.message || e)); } catch (_) {} }
})();
