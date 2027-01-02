/* ============================================================
   EAGLERCRAFT NEXUS: launching and running a game.
   NGame.launch(id, build, {join, world, mod}) (join: a server's address, world: a friend's shared world, see js/ingame.js, mod: {key, name}, see js/mods.js) writes the Locker profile into the game's storage, downloads the game page with
   the green DOWNLOADING bar on Home, then runs it in the Play view (or in a window of its own, or a new tab: Settings > Game > How games open).
   The download is kept (js/games.js), so a version that's been played starts without downloading again.
   While a game runs, its console is watched (it's on the same address as Nexus) so a crash opens the crash dialog,
   and screenshots it saves (F2) are copied into the Gallery.
   ============================================================ */
(function () {
  const {$, esc, load, save, mb, toast, notify, openModal, closeModal, S, buildOf, ICON} = window.N;
  let dl = null;          /* {ctl, v, b} while downloading */
  let lastErr = null;     /* {id, text}: the last game's first error, for "Report a problem" */
  let cur = null;         /* {v, b, url, frame, pop, started, log: []} while playing. pop: the game's own window, if it has one */
  let pop = null;         /* {w, state, timer}: that window, from the moment it opens */

  const CRASH = /eag26 fatal|main thread has exited|Game Crashed|---- Minecraft Crash Report|ReportedException|out of memory|RuntimeError: unreachable|CompileError|LinkError/i;
  const ERR = /\[(?:ERROR|FATAL)\]|\/ERROR\]|\/FATAL\]|Exception|Error:/;
  const NOT_ERR = /^\[(?:MC-INIT|MC-CLINIT-\d+|MAIN)\]|Failed to load resource|GL Driver Message|support: (?:true|false)$/i;

  function chime() {
    if (!S.settings.sound) return;
    try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(.06, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + .35); o.start(); o.stop(a.currentTime + .36); } catch (e) {}
  }

  /* the Locker name and skin go into every game profile before a game starts (js/skins.js) */
  async function syncProfile(v) {
    await NLua.tidy(v);
    if (!window.FSkins) return;
    try { await FSkins.ready; await FSkins.syncAll(); await FSkins.syncNames(); } catch (e) { console.warn("[nexus] profile sync", e); }
  }

  function remember(v, b) {
    const rec = load("nexus.recent", []).filter(r => r.id !== v.id);
    rec.unshift({id: v.id, build: b.label, at: Date.now()});
    save("nexus.recent", rec.slice(0, 8));
    const st = load("nexus.stats", {total: 0, last: null}); st.last = {id: v.id, at: Date.now()}; save("nexus.stats", st);
  }
  function addPlaytime() {
    if (!cur || !cur.started) return;
    const st = load("nexus.stats", {total: 0, last: null}); st.total += Date.now() - cur.started; cur.started = Date.now(); save("nexus.stats", st);
  }
  addEventListener("pagehide", addPlaytime);
  setInterval(addPlaytime, 60000);

  /* ---------- download bar ---------- */
  function showDl(on, v) {
    const box = $("#launchBox");
    box.classList.toggle("dl", on); $("#launchCtl").hidden = !on; $("#dl").hidden = !on;
    $("#launchT").textContent = on ? "Downloading" : "Launch";
    if (!on) { N.paintLaunch(); return; }
    $("#dlBar").style.width = "0%"; $("#dlFile").textContent = `Fetching ${v.short} game files…`; $("#dlAmt").textContent = "";
    say(0, $("#dlFile").textContent);
  }
  /* gets the game ready and returns the address to open it from, or null if it was cancelled */
  async function download(b, v) {
    const ctl = new AbortController(); dl = {ctl, v, b};
    try {
      const keep = await NGames.ready(), have = keep && await NGames.saved(b.url);
      if (ctl.signal.aborted) return null;
      if (have && !NGames.stale(b.url)) return NGames.local(b.url);
      showDl(true, v);
      /* games can't be saved here: open the game itself. Downloading it first would only make it download twice. */
      if (!keep) return b.url;
      const total = b.size || 0; let last = 0;
      $("#dlFile").textContent = "Fetching " + b.url.split("/").slice(-2).join("/");
      try {
        await NGames.fetchInto(b.url, total, ctl.signal, got => {
          if (Date.now() - last < 120) return;
          const pct = total ? Math.min(99, got / total * 100) : 50, amt = mb(got) + (total ? " / " + mb(Math.max(total, got)) : "");
          last = Date.now(); $("#dlBar").style.width = pct + "%"; $("#dlAmt").textContent = amt;
          say(pct, `Downloading ${amt}. Only needed the first time.`);
        });
      } catch (e) {
        if (ctl.signal.aborted) return null;
        /* offline, blocked or no space: use the older saved copy if there is one, or let the browser try */
        console.warn("[nexus] download", e);
        return have ? NGames.local(b.url) : b.url;
      }
      $("#dlBar").style.width = "100%";
      chime();
      return NGames.local(b.url);
    } finally { dl = null; showDl(false); }
  }

  /* ---------- the game's own window ---------- */
  /* It opens on game-window.html, which asks windowState() how the download is going and then goes to the game. It has to
     open right after a click, or the browser blocks it. Browsers keep a thin bar with the address on it; the installed app doesn't. */
  const WIN = "nexus.win";   /* its last size and place */
  const say = (pct, text) => { if (pop) Object.assign(pop.state, {pct, text}); };
  /* Chrome on a Mac turns every pop-up into a tab while the browser is full screen (not in the installed app), and a page
     can't change that. So the player is told to leave full screen. fullMac: known before opening. isTab: seen afterwards,
     when the "window" isn't the height that was asked for and has the launcher's own edges. Phones always get a tab, which is fine there. */
  const MAC = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2;
  /* full screen, the app and a tab look the same ("fullscreen"), so this remembers which one it was before that */
  const mode = m => matchMedia(`(display-mode: ${m})`), appModes = ["standalone", "window-controls-overlay"].map(mode);
  const noteApp = () => { try { if (appModes.some(m => m.matches)) sessionStorage.setItem("nexus.app", "1"); else if (mode("browser").matches) sessionStorage.removeItem("nexus.app"); } catch (e) {} };
  noteApp(); [...appModes, mode("browser")].forEach(m => m.addEventListener("change", noteApp));
  const inApp = () => { try { return sessionStorage.getItem("nexus.app") === "1"; } catch (e) { return false; } };
  const fullMac = () => MAC && !inApp() && !document.fullscreenElement && matchMedia("(display-mode: fullscreen)").matches;
  const edges = w => [w.screenX, w.outerWidth, w.screenY + w.outerHeight];
  const isTab = p => MAC && !inApp() && Math.abs(p.w.innerHeight - p.h) > 20 && edges(p.w).every((n, i) => Math.abs(n - edges(window)[i]) < 3);
  function openWindow(v) {
    const sw = screen.availWidth, sh = screen.availHeight, at = load(WIN, null) || {};
    const w = Math.round(Math.min(at.w || sw * .66, sw)), h = Math.round(Math.min(at.h || w * 9 / 16, sh * .9));
    const x = at.x == null ? (screen.availLeft || 0) + (sw - w) / 2 : at.x, y = at.y == null ? (screen.availTop || 0) + (sh - h) / 2 : at.y;
    const win = window.open("game-window.html", "nexus-game-" + Date.now(), `popup=yes,width=${w},height=${h},left=${Math.round(x)},top=${Math.round(y)}`);
    if (!win || win.closed) return null;
    const p = {w: win, h, at0: Date.now(), state: {name: v.name, img: new URL(v.img, location.href).href, pct: 0, text: "Getting ready…", go: ""}};
    p.timer = setInterval(tend, 400, p);
    return p;
  }
  function tend(p) {
    if (p.w.closed) {
      clearInterval(p.timer);
      if (pop !== p) return;
      if (cur && cur.pop === p) quit(); else { pop = null; if (dl) dl.ctl.abort(); }
      return;
    }
    try {
      const w = p.w, d = w.document;   /* throws when the game is on another address */
      /* only just after it opens: later on, both windows may simply be maximized */
      if (Date.now() - p.at0 < 3000 && isTab(p)) { p.tab = true; closeWindow(p); if (dl) dl.ctl.abort(); else if (cur && cur.pop === p) quit(); p.again(); return; }
      if (w.outerWidth < screen.availWidth && w.innerWidth > 200 && !d.fullscreenElement) {
        const at = {w: w.innerWidth, h: w.innerHeight, x: w.screenX, y: w.screenY}, s = JSON.stringify(at);
        if (p.at !== s) { p.at = s; save(WIN, at); }
      }
      /* the game's page is there, or there again after a reload */
      if (cur && cur.pop === p && d.readyState === "complete" && !/\/game-window(\.html)?$/.test(w.location.pathname) && !w.__nxSeen) { w.__nxSeen = true; loaded(cur); }
    } catch (e) {}
  }
  /* games ask "Leave site?" before they close. Not when Nexus is the one closing them */
  const calm = w => { try { w.addEventListener("beforeunload", e => e.stopImmediatePropagation(), true); } catch (e) {} };
  function closeWindow(p) { if (!p) return; clearInterval(p.timer); if (pop === p) pop = null; calm(p.w); p.w.close(); }
  function blocked(v, again, tab) {
    const box = openModal(`<div class="up-pop" style="width:min(520px,100%);flex-direction:column;gap:14px"><button class="modal-x" data-close>${ICON.x}</button>
      <h2 style="margin:0;font-size:24px">${tab ? "Leave full screen first" : "Your browser blocked the game window"}</h2>
      <p class="muted" style="margin:0;line-height:1.5">${tab ? `While your browser is full screen, your Mac opens the game as a tab instead of a window. Press <b>Control + Command + F</b> or the green button at the top left, then press Open window.` : "Press Open window to try again. If it stays blocked, allow pop-ups for this site in the address bar."}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn btn-acc" id="bkWin">Open window</button><button type="button" class="btn" id="bkHere">Play here instead</button></div></div>`);
    $("#bkWin", box).onclick = () => { closeModal(); again({}); };
    $("#bkHere", box).onclick = () => { closeModal(); again({here: true}); };
  }

  /* ---------- launch ---------- */
  let leaving = false;
  async function launch(id, build, opt) {
    opt = opt || {};
    if (dl) { toast("A version is already downloading"); return; }
    const v = findVersion(id); if (!v) return;
    const b = buildOf(v, build || S.vset(id).build || S.sel.build);
    S.sel = {id: v.id, build: b.label};
    const vs = S.vset(v.id), newTab = vs.newTab == null ? S.settings.newTab : vs.newTab;
    let own = null;
    if (!newTab && S.settings.win && !opt.here) {
      /* Nexus's own Full screen button can be undone from here; the browser's or the Mac's full screen can't */
      if (document.fullscreenElement) { if (leaving) return; leaving = true; await document.exitFullscreen().catch(() => {}); leaving = false; }
      const again = o => begin(id, build, Object.assign({}, opt, o)), full = fullMac();
      own = full ? null : openWindow(v);
      if (!own) { blocked(v, again, full); return; }
      own.again = () => blocked(v, again, true);
    }
    if (cur) quit(true);
    pop = own;
    const join = opt.join || vs.join || "";
    const world = opt.world || null, mod = opt.mod || null;
    const query = mod ? "?nxMod=" + encodeURIComponent(mod.key) : world ? "?nxWorld=" + encodeURIComponent(JSON.stringify(world)) : join ? "?joinServer=" + encodeURIComponent(join) : "";
    if (newTab) {
      const w = window.open("about:blank", "_blank");
      const [keep] = await Promise.all([NGames.ready(), syncProfile(v)]);
      const url = (keep ? NGames.local(b.url) : b.url) + query;
      if (keep) NGames.played(b.url);
      remember(v, b); count(v, b);
      if (w) w.location.href = url; else location.href = url;
      if (world) worldHelp(v, world);
      if (mod) toast("Press Singleplayer to play with " + mod.name);
      return;
    }
    if (location.hash !== "#home") location.hash = "#home";
    let [from] = await Promise.all([download(b, v), syncProfile(v)]);
    if (own && own.w.closed) from = null;   /* closed just as the download finished */
    if (!from) { closeWindow(own); if (!own || !own.tab) toast("Download cancelled"); return; }
    /* only sw.js can put a mod into the game, and it only sees the saved copy's address */
    if (mod && !from.startsWith(NGames.local(b.url))) { closeWindow(own); toast("The game couldn't be saved on this device, and data packs need that. Free up some space and try again."); return; }
    count(v, b);
    mount(v, b, from + query, mod);
    if (world) worldHelp(v, world);
    if (mod) modHelp(mod);
  }
  /* games can't open a friend's world by themselves. Up to 1.12 it's in the Multiplayer list (js/ingame.js puts it there);
     newer ones have no such list and ask for the code. The code also helps when the player's game uses another relay. */
  function worldHelp(v, w) {
    const byCode = /^26\./.test(v.ver) || +(/\b1\.(\d+)/.exec(v.ver) || [])[1] > 12;
    const bar = $("#playTip"), code = `<button type="button" class="btn" data-code title="Relay: ${esc(w.relay)}">${ICON.copy}Code: ${esc(w.code)}</button>`;
    bar.innerHTML = `<span>${byCode ? "To join, press <b>Singleplayer</b> in the game (then <b>Create New World</b> if you see your own worlds), <b>Join LAN World</b> or <b>Join Shared World</b>, and type the code."
      : `To join, press <b>Multiplayer</b> in the game and pick <b>${esc(w.name)}</b>. Stuck on “Logging in”? Cancel and try again.`}</span>
      ${code}<button type="button" class="msg" data-x aria-label="Close">${ICON.x}</button>`;
    bar.hidden = false;
    bar.onclick = e => { if (e.target.closest("[data-x]")) bar.hidden = true; if (e.target.closest("[data-code]")) { navigator.clipboard?.writeText(w.code).catch(() => {}); toast("World code copied"); } };
  }
  function modHelp(mod) {
    const bar = $("#playTip");
    bar.innerHTML = `<span>Playing with the <b>${esc(mod.name)}</b> data pack. Press <b>Singleplayer</b> and make a new world. If the game warns about experimental features, press <b>Yes</b> or <b>Proceed</b>. Worlds made with this data pack are kept apart from your other worlds.</span><button type="button" class="msg" data-x aria-label="Close">${ICON.x}</button>`;
    bar.hidden = false;
    bar.onclick = e => { if (e.target.closest("[data-x]")) bar.hidden = true; };
  }
  /* js/modgame.js, when something about a mod didn't work */
  addEventListener("message", e => { if (e.origin === location.origin && cur && cur.mod && e.source === cur.frame.contentWindow && e.data && e.data.nexusMod === cur.mod.key) toast(String(e.data.problem)); });
  const changed = () => dispatchEvent(new Event("nexus:game"));
  const count = (v, b) => { if (window.NFeedback) NFeedback.countPlay(v, b); };

  function mount(v, b, url, mod) {
    const box = $("#playBox"), own = pop;
    $("#pbFull").hidden = !!own;
    if (own) {
      box.innerHTML = `<div class="play-load"><img src="images/logo.webp" alt="" style="animation:none"><b>${esc(v.short)}</b><small>The game is open in its own window. Keep Nexus open to save screenshots to your Gallery.</small><button type="button" class="btn btn-acc" id="pbShow">Show the game</button></div>`;
      $("#pbShow").onclick = show;
      cur = {v, b, url, mod, pop: own, frame: {contentWindow: own.w}, started: Date.now(), log: [], crashed: false};
      Object.assign(own.state, {pct: 100, text: "Starting the game…", go: url});
      playing(v, b, mod, "In its own window");
      return;
    }
    box.innerHTML = `<div class="play-load" id="playLoad"><img src="images/logo.webp" alt=""><b>STARTING ${esc(v.short)}</b><small>Click the game once it appears to give it your keyboard.</small></div>`;
    const f = document.createElement("iframe");
    f.allow = "fullscreen; autoplay; gamepad; clipboard-read; clipboard-write; pointer-lock";
    f.setAttribute("allowfullscreen", "");
    f.src = url;
    box.appendChild(f);
    if (N.zoomIn) N.zoomIn(); /* js/home.js: into the player, over the game while it loads */
    cur = {v, b, url, mod, frame: f, started: Date.now(), log: [], crashed: false};
    f.addEventListener("load", () => {
      /* faded out, then removed: left in place it would keep animating over the game */
      const cover = $("#playLoad");
      if (cover) { setTimeout(() => cover.classList.add("gone"), 400); setTimeout(() => cover.remove(), 1000); }
      loaded(cur);
      try { f.contentWindow.focus(); } catch (e) { f.focus(); }
    });
    playing(v, b, mod, "Runs in Nexus");
  }
  /* the game's page has loaded */
  function loaded(c) {
    if (c.url.startsWith(NGames.local(c.b.url))) { NGames.played(c.b.url); setTimeout(NGames.check, 20000, c.b.url); }
    watch(c.frame);
  }
  function playing(v, b, mod, where) {
    remember(v, b);
    $("#pbName").textContent = v.name; $("#pbSub").textContent = [b.label, mod ? "With " + mod.name : where].filter(Boolean).join(" · ");
    $("#topGame").textContent = "Playing " + v.name;
    N.paintMe();
    $("#playTip").hidden = true;
    location.hash = "#play";
    changed();
  }

  /* ---------- watching the game (same address only) ---------- */
  function watch(f) {
    let w; try { w = f.contentWindow; void w.document; } catch (e) { return; }  /* other address: can't watch */
    const c = cur; if (!c) return;
    const line = (lvl, args) => {
      let s; try { s = Array.from(args).map(a => a instanceof Error ? (a.stack || a.message) : typeof a === "object" ? JSON.stringify(a) : String(a)).join(" "); } catch (e) { s = String(args[0]); }
      c.log.push(`[${new Date().toLocaleTimeString()}] [${lvl}] ${s}`); if (c.log.length > 400) c.log.splice(0, c.log.length - 400);
      if (!c.firstErr && lvl !== "log" && ERR.test(s) && !NOT_ERR.test(s)) { c.firstErr = s.split("\n")[0].slice(0, 200); lastErr = {id: c.v.id, text: c.firstErr}; }
      if (!c.crashed && CRASH.test(s)) { c.crashed = true; c.cause = s.split("\n")[0].slice(0, 200); lastErr = {id: c.v.id, text: c.cause}; setTimeout(() => crashDialog(c), 300); }
    };
    try {
      for (const lvl of ["log", "info", "warn", "error"]) {
        const orig = w.console[lvl].bind(w.console);
        w.console[lvl] = function () { line(lvl, arguments); return orig.apply(null, arguments); };
      }
      w.addEventListener("error", e => line("error", [e.error || e.message]));
      w.addEventListener("unhandledrejection", e => line("error", [e.reason]));
      /* screenshots: the game saves them by clicking a download link; copy those pictures into the Gallery */
      const A = w.HTMLAnchorElement && w.HTMLAnchorElement.prototype;
      if (A && !A.__nexus) {
        const click = A.click; A.__nexus = true;
        A.click = function () {
          try {
            const name = this.download || "";
            if (/\.(png|jpe?g)$/i.test(name) && /^(blob|data):/.test(this.href)) {
              fetch(this.href).then(r => r.blob()).then(blob => window.NGallery && NGallery.add({id: Date.now() + "-" + Math.random().toString(36).slice(2, 8), name, blob, size: blob.size, at: Date.now(), ver: c.v.id}))
                .then(() => toast("Screenshot saved to your Gallery")).catch(() => {});
            }
          } catch (e) {}
          return click.apply(this, arguments);
        };
      }
    } catch (e) { console.warn("[nexus] can't watch the game", e); }
  }

  function crashDialog(c) {
    if (!cur || cur !== c) return;
    notify("Game crash: " + c.v.name, c.cause || "The game stopped with an error.");
    const log = () => [`Eaglercraft Nexus 1.0.0 crash log`, `Version: ${c.v.name} (${c.b.label || "default"})`, `Game: ${c.url}`, ...(c.mod ? [`Data pack: ${c.mod.name}`] : []), `Browser: ${navigator.userAgent}`, `Time: ${new Date().toString()}`, "", ...c.log].join("\n");
    const box = openModal(`<div class="crash"><button class="modal-x" data-close>${ICON.x}</button>
      <img class="crash-icon" src="images/crash-icon.webp" alt="">
      <h2>Game Crash Detected</h2>
      <p>${esc(c.v.name)} stopped with an error and can't keep running.</p>
      <h4>Suspected Cause</h4>
      <span class="cause" title="${esc(c.cause || c.firstErr || "")}">${esc(c.cause || c.firstErr || "Unknown error")}</span>
      <div class="acts">
        <button class="btn big" id="crRe"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17 13.5h.01"/></svg>Relaunch Game</button>
        <i></i>
        <button class="btn" id="crCopy">${ICON.copy}Copy Crash Log</button><button class="btn" id="crOpen"><svg viewBox="0 0 24 24"><path d="M3 18V6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 13.5h7M12.5 11l2.5 2.5-2.5 2.5"/></svg>Open Crash Log</button>
      </div>
      <p class="foot">If this issue persists, please reach out to <button type="button" id="crReport">Support</button>.</p></div>`);
    $("#crRe", box).onclick = () => { closeModal(); begin(c.v.id, c.b.label, {mod: c.mod}); };
    $("#crCopy", box).onclick = () => { navigator.clipboard?.writeText(log()); toast("Crash log copied"); };
    $("#crOpen", box).onclick = () => { const u = URL.createObjectURL(new Blob([log()], {type: "text/plain"})); window.open(u, "_blank"); };
    $("#crReport", box).onclick = () => NFeedback.open({id: c.v.id, kind: "Crashes or freezes"});
  }

  function quit(silent) {
    if (!cur) return;
    addPlaytime();
    closeWindow(cur.pop);
    $("#playBox").innerHTML = "";
    cur = null; $("#playTip").hidden = true; changed();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (silent) return;
    /* its window can be closed while the player is on another page here: that page stays */
    if (location.hash === "#play") location.hash = "#home"; else { $("#topGame").hidden = true; N.paintLaunch(); }
  }
  /* back to the game that's open */
  function show() { if (cur && cur.pop) cur.pop.w.focus(); else if (cur) location.hash = "#play"; else if (pop) pop.w.focus(); }

  /* play bar */
  $("#pbFull").onclick = () => { const el = $("#playBox"); (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).then(() => { try { cur.frame.contentWindow.focus(); } catch (e) {} }).catch(() => toast("Fullscreen isn't available here")); };
  $("#pbReload").onclick = async () => { if (!cur) return; const c = cur, {v, b, url, mod} = c; addPlaytime(); await NLua.tidy(v); if (cur !== c) return; if (cur.pop) { calm(cur.pop.w); cur.pop.w.location.reload(); show(); return; } mount(v, b, url, mod); if (mod) modHelp(mod); };
  $("#pbTab").onclick = () => { if (!cur) return; const u = cur.url; quit(); window.open(u, "_blank"); };
  $("#pbReport").onclick = () => NFeedback.open();
  $("#pbQuit").onclick = () => quit();
  /* keys pressed on the play bar go back to the game */
  addEventListener("keydown", e => { if (cur && !cur.pop && location.hash === "#play" && document.activeElement !== cur.frame && !e.target.closest("input,textarea,select,#scrim")) { try { cur.frame.contentWindow.focus(); } catch (err) {} } });

  /* from the click until the game is open, or didn't open. The music on Home (js/music.js) is quiet meanwhile */
  let starting = 0;
  const tellLaunch = n => { starting += n; dispatchEvent(new Event("nexus:launching")); };
  const begin = async (...a) => { tellLaunch(1); try { return await launch(...a); } finally { tellLaunch(-1); } };

  window.NGame = {
    launch: begin, quit, show,
    launching: () => starting > 0,
    windowState: w => pop && pop.w === w ? pop.state : null,
    cancel: () => { if (dl) dl.ctl.abort(); },
    running: () => !!cur,
    downloading: () => !!dl,
    lastError: () => lastErr,
    current: () => cur ? {id: cur.v.id, build: cur.b.label} : null
  };
})();
