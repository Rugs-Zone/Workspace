(() => { /* the mail page writes its document again after loading (same window, new page): run once per document, not per window */ if (window.__rzBoot === document.documentElement) return; window.__rzBoot = document.documentElement;
  const D = window.rzDesktop; if (!D) return;
  const bad = (w, e) => { try { D.log(w + ': ' + (e && e.message || e)); } catch {} };
  try { Object.defineProperty(window, '__rzAsk', { configurable: true, get: () => null, set: v => { if (v) D.ask(v); } }); } catch (e) { bad('ask', e); }
  let lastN = -1, lastDark = null, t = 0, fails = 0;
  const unread = () => { const seen = {}; document.querySelectorAll('.fi[data-f="inbox"]').forEach(b => { const c = b.querySelector('.c'); seen[b.dataset.box] = c ? parseInt(c.textContent, 10) || 0 : 0; });
    return Object.values(seen).reduce((a, v) => a + v, 0); };
  const badge = n => { if (!n) return ''; const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d');
    x.fillStyle = '#c50f1f'; x.beginPath(); x.arc(16, 16, 16, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 18px Segoe UI'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n > 99 ? '99+' : n, 16, 17); return k.toDataURL(); };
  const dark = () => { const r = document.documentElement; return r.dataset.theme ? r.dataset.theme === 'dark' : (r.classList.contains('dark') || (document.body && document.body.classList.contains('dark')) || matchMedia('(prefers-color-scheme: dark)').matches); };
  const tick = () => { t = 0;
    try { (() => {
  const P = {"new":"<path d=\"M3 6h18v12H3zM3 7l9 6 9-6\"/>","del":"<path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13\"/>","arc":"<path d=\"M4 5h16v4H4zM5 9v10h14V9M10 13h4\"/>","done":"<path d=\"M5 12l5 5 9-10\"/>","rep":"<path d=\"M9 6l-5 5 5 5M4 11h10c4 0 6 3 6 7\"/>","all":"<path d=\"M8 6l-5 5 5 5M13 6l-5 5 5 5M8 11h7c4 0 6 3 6 7\"/>","fwd":"<path d=\"M15 6l5 5-5 5M20 11H10c-4 0-6 3-6 7\"/>","flag":"<path d=\"M5 21V4h13l-3 4 3 4H5\"/>","unr":"<path d=\"M3 9l9-6 9 6v11H3zM3 9l9 6 9-6\"/>","snz":"<path d=\"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2\"/>","io":"<path d=\"M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5\"/>","mv":"<path d=\"M3 6h6l2 3h10v10H3z\"/>","more":"<path d=\"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z\"/>"}, CSS = "\n#rzTick,header.top .hamb{display:none!important}\nheader.top{background:#f0f0f0!important;color:#222!important;border-bottom:0!important}\nheader.top .logo,header.top .logo em,header.top .hamb,header.top .ib{color:#222!important}\nheader.top .logo em{color:#d9480f!important}\nheader.top .search{background:#fff!important;border:1px solid #c8c8c8!important;color:#555!important;max-width:560px;margin-inline:auto}\nheader.top .search input{color:#222!important}\nheader.top .search input::placeholder{color:#666!important}\nheader.top .search button{color:#333!important;border-color:#ccc!important;background:#f4f4f4!important}\nheader.top #meName{color:#222!important}\nheader.top .zoomc,header.top #fsBtn,header.top #hdrFb,header.top #syncBtn{display:none!important}\nheader.top #mbx{color:#222!important}\n#rzTabs{background:#f0f0f0!important;border:0!important;padding-left:72px!important}\n#rzCmd{background:#fff!important;margin:2px 8px 6px 68px;border:1px solid #ddd!important;border-radius:8px;gap:2px!important;padding:3px 8px!important}\n#rzCmd button{border:0!important;background:transparent!important;color:#222!important;display:inline-flex;align-items:center;gap:6px;min-height:32px;font-weight:500!important}\n#rzCmd button:hover{background:#eaeaea!important}\n#rzCmd button:focus-visible{outline:2px solid #0f6cbd}\n#rzCmd .nm{color:#c2410c!important}\n#rzCmd svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}\n#rzCmd .rz-ico span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}\n.rail{width:60px!important;background:#f0f0f0!important}\n.rail button{font-size:10px!important;color:#333!important}\nbody:not(.rz-more) #rail button:is([data-app=dash],[data-app=contacts],[data-app=files],[data-app=news],[data-app=act],[data-app=admin],#railFb):not([aria-current=true]){display:none!important}\n.mp{background:#fff!important;color:#1b1b1b!important;opacity:1!important;backdrop-filter:none!important;border:1px solid #c4c4c4!important;border-radius:6px!important;box-shadow:0 4px 14px rgba(0,0,0,.25)!important;padding:12px 34px 12px 12px!important;position:relative;animation:none}\n.mp .mh,.mp .ft,.mp .mpb,.mp>*:not(.mh):not(.mr):not(.mx):not(.mk):not(b){display:none!important}\n.mp.crit{border-left:5px solid #c50f1f!important}\n.mp.crit .mh{display:block!important}\n.mp .mr *{color:#1b1b1b}\n.mp .mx{position:absolute!important;top:6px;right:6px;color:#333!important;background:transparent!important;font-size:18px!important;width:26px;height:26px;opacity:1!important}\nheader.top{-webkit-app-region:drag;padding-right:calc(100vw - env(titlebar-area-width,calc(100vw - 150px)) + 8px)!important}\nheader.top :is(button,input,select,a,label,.search){-webkit-app-region:no-drag}\nheader.top .logo{display:flex!important}\nheader.top .logo img{display:none!important}\n#layer>*{padding-top:env(titlebar-area-height,0px)!important;box-sizing:border-box}\n#rzTabs{padding-left:14px!important}\n#rzCmd{margin-left:8px!important}\n#rzCmd .rz-ico span{position:static!important;width:auto!important;height:auto!important;clip-path:none!important}\n#rzCmd button.nm{background:#c2410c!important;color:#fff!important;border-radius:6px;padding-inline:14px!important}\n#rzCmd button:is([data-c=rep],[data-c=all]){color:#7b2d8e!important}\n#rzCmd button[data-c=fwd]{color:#0f6cbd!important}\n#rzCmd button[data-c=done]{color:#1e6b25!important}\n#rzCmd button[data-c=flag]{color:#b91c1c!important}\n.rtb button[data-rzpaint][aria-pressed=true]{background:#0f6cbd!important;color:#fff!important}\n/* 9 Dec 2026 (audit P1-22): dark mode */\n:is([data-theme=dark],.dark) header.top,:is([data-theme=dark],.dark) #rzTabs,:is([data-theme=dark],.dark) .rail{background:#1f1f1f!important;color:#eee!important}\n:is([data-theme=dark],.dark) header.top :is(.logo,.ib,#meName,#mbx),:is([data-theme=dark],.dark) .rail button{color:#eee!important}\n:is([data-theme=dark],.dark) header.top .search{background:#2b2b2b!important;border-color:#555!important;color:#ddd!important}\n:is([data-theme=dark],.dark) header.top .search input{color:#eee!important}\n:is([data-theme=dark],.dark) header.top .search input::placeholder{color:#aaa!important}\n:is([data-theme=dark],.dark) header.top .search button{background:#333!important;color:#eee!important;border-color:#555!important}\n:is([data-theme=dark],.dark) #rzCmd{background:#2b2b2b!important;border-color:#444!important}\n:is([data-theme=dark],.dark) #rzCmd button{color:#eee!important}\n:is([data-theme=dark],.dark) #rzCmd button:hover{background:#3a3a3a!important}\n:is([data-theme=dark],.dark) #rzCmd button:is([data-c=rep],[data-c=all]){color:#d9a6e8!important}\n:is([data-theme=dark],.dark) #rzCmd button[data-c=fwd]{color:#7fb8ef!important}\n:is([data-theme=dark],.dark) #rzCmd button[data-c=done]{color:#8fd694!important}\n:is([data-theme=dark],.dark) #rzCmd button[data-c=flag]{color:#f28b8b!important}\n:is([data-theme=dark],.dark) .mp{background:#2b2b2b!important;color:#eee!important;border-color:#555!important}\n:is([data-theme=dark],.dark) .mp .mr *,:is([data-theme=dark],.dark) .mp .mx{color:#eee!important}\n";
  const icon = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[k] + '</svg>';
  let st = document.getElementById('rz-look');
  if (!st) { st = document.createElement('style'); st.id = 'rz-look'; document.head.appendChild(st); st.textContent = CSS; }
  else if (st !== document.head.lastElementChild) document.head.appendChild(st);
  const cmd = document.getElementById('rzCmd');
  if (cmd && !cmd.dataset.rz) { cmd.dataset.rz = 1;
    cmd.insertAdjacentHTML('beforeend', '<span class="sp"></span><button type="button" data-rzio>Send/Receive</button>');
    cmd.querySelector('[data-rzio]').onclick = () => { const s = document.getElementById('syncBtn'); if (s) s.click(); };
    cmd.querySelectorAll('button').forEach(b => { const k = b.dataset.c || 'io', t = b.textContent;
      b.title = t; b.setAttribute('aria-label', t); b.innerHTML = icon(k) + '<span>' + t + '</span>';
      if (['del','arc','rep','all','fwd','flag'].includes(k)) b.classList.add('rz-ico'); }); }
  if (cmd && !cmd.querySelector('[data-rzmv]')) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.rzmv = 1; b.innerHTML = icon('mv') + '<span>Move to</span>';
    b.onclick = e => { e.stopPropagation(); const m = document.querySelector('#read [data-moreacts]'); if (m) m.click(); else toast('Open a mail first'); };
    const f = cmd.querySelector('[data-c=flag]'); if (f) f.before(b); }
  // Format Painter: copy the look of the selected words, then select other words to paint them.
  const bar = document.querySelector('.rtb');
  if (bar && !bar.querySelector('[data-rzpaint]')) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.rzpaint = 1; b.textContent = '🖌'; b.title = 'Format Painter';
    b.setAttribute('aria-label', 'Format Painter'); b.setAttribute('aria-pressed', 'false');
    const TOG = ['bold','italic','underline','strikeThrough'], VAL = ['fontName','fontSize','foreColor','hiliteColor'];
    b.onmousedown = e => e.preventDefault();
    b.onclick = e => { e.preventDefault(); e.stopPropagation();
      if (window.__rzPaint) { window.__rzPaint = null; b.setAttribute('aria-pressed', 'false'); return; }
      const s = getSelection(); if (!s.rangeCount || !s.anchorNode.parentElement.closest('[contenteditable]')) { toast('Select the styled words first'); return; }
      window.__rzPaint = { t: TOG.map(c => document.queryCommandState(c)), v: VAL.map(c => document.queryCommandValue(c)) }; b.setAttribute('aria-pressed', 'true'); };
    bar.prepend(b);
    if (!window.__rzPaintOn) { window.__rzPaintOn = 1; document.addEventListener('mouseup', e => {
      const p = window.__rzPaint, ed = e.target.closest && e.target.closest('[contenteditable]'); if (!p || !ed || getSelection().isCollapsed) return;
      TOG.forEach((c, i) => { if (document.queryCommandState(c) !== p.t[i]) document.execCommand(c); });
      VAL.forEach((c, i) => { if (p.v[i]) document.execCommand(c, false, p.v[i]); });
      window.__rzPaint = null; document.querySelectorAll('[data-rzpaint]').forEach(x => x.setAttribute('aria-pressed', 'false')); }); }
  }
  const tabs = document.getElementById('rzTabs');
  if (tabs && !tabs.querySelector('[data-rzm]')) {
    const mk = (id, label) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.rzm = id; b.onclick = e => { e.stopPropagation(); window.__rzAsk = id; }; return b; };
    tabs.prepend(mk('file', 'File')); const h = tabs.querySelector('[data-t=home]'); if (h) h.after(mk('io', 'Send / Receive')); }
  // Mail in its own window: double click a mail in the list, or press "New window".
  if (!window.__rzPop) { window.__rzPop = 1; document.addEventListener('dblclick', e => {
    if (e.target.closest('.m[data-open]') && !e.target.closest('button,input,a')) window.__rzAsk = 'pop'; }); }
  if (cmd && !cmd.querySelector('[data-rzpop]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.rzpop = 1; b.textContent = 'New window'; b.title = 'Open this mail in its own window';
    b.onclick = e => { e.stopPropagation(); window.__rzAsk = 'pop'; }; const s = cmd.querySelector('.sp'); if (s) s.before(b); else cmd.appendChild(b); }
  const rail = document.getElementById('rail');
  if (rail && rail.children.length && !rail.querySelector('#rzMore')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'rzMore';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7">' + P.more + '</svg>More';
    b.setAttribute('aria-expanded', document.body.classList.contains('rz-more'));
    b.onclick = e => { e.stopPropagation(); b.setAttribute('aria-expanded', document.body.classList.toggle('rz-more')); }; rail.appendChild(b); }
})(); } catch (e) { if (fails++ < 5) bad('look', e); }
    try { (() => { const d = document.getElementById('preload'); if (!d) return; d.style.display = 'none'; const b = document.getElementById('preSkip'); if (b) b.click(); })(); } catch (e) { bad('loader', e); }
    try { const n = unread(); if (n !== lastN) { lastN = n; D.unread(n, badge(n)); } } catch (e) { bad('unread', e); }
    try { const d = dark(); if (d !== lastDark) { lastDark = d; D.theme(d); } } catch (e) { bad('theme', e); } };
  const soon = () => { if (!t) t = setTimeout(tick, 300); };
  new MutationObserver(soon).observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  if (document.body) new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', soon); } catch {}
  /* 1.8.5: LIVE DESKTOP PARTS - desk/live.js on the Rugs Email site, loaded only by this app (the browser never loads it).
     Fixes to the desktop look and buttons reach every PC with an ordinary push - no new version, no restart. A copy is kept
     on this PC by the offline store, so it also runs without internet. Only a file that starts with the agreed first line is run. */
  try { window.RZ_DESK = '1.8.5'; fetch('/desk/live.js', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => { if (!t || !t.startsWith('/* rugs-desk-live')) return;
    const s = document.createElement('script'); s.textContent = t; (document.head || document.documentElement).appendChild(s); }).catch(e => bad('live', e)); } catch (e) { bad('live', e); }
  tick(); })()