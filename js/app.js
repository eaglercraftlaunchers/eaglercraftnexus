/* ============================================================
   EAGLERCRAFT NEXUS: the launcher's pages (everything but the Locker, js/locker.js, and running a game, js/game.js).
   One page; the #hash picks the view (#home, #versions, #locker, #messages, #servers, #gallery, #play; #versions/modded opens the modded clients, #versions/modded/1.8 the ones for 1.8,
   #servers/<address> a server's own page).
   Everything is kept in this browser's localStorage ("nexus.*"), apart from the username and skin, which use the
   keys the games read ("eag.name", "eag.skin", see js/skins.js).
   ============================================================ */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const mb = n => (n / 1048576).toFixed(1) + " MB";
  const ago = t => {
    const s = Math.max(1, (Date.now() - t) / 1000);
    for (const [n, u] of [[86400 * 365, "year"], [86400 * 30, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]])
      if (s >= n) { const k = Math.floor(s / n); return `${k} ${u}${k > 1 ? "s" : ""} ago`; }
    return "just now";
  };
  /* the same, short: "2m ago" */
  const agoShort = t => ago(t).replace(/^(\d+) (month|.)\w* /, (m, n, u) => n + (u === "month" ? "mo" : u) + " ");
  const ICON = {
    rack: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M7.5 7.5h.01M7.5 16.5h.01"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><rect x="4" y="4.5" width="16" height="13" rx="3"/><path d="M8 21l3-3.5M8.5 10h7M8.5 13h4"/></svg>',
    open: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 14l6-6M11 8h5v5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.6 1.5A3.8 3.8 0 0 1 17.5 18z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><path d="M4 6.5A1.5 1.5 0 0 1 5.5 5H10l2 2.5h6.5A1.5 1.5 0 0 1 20 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/></svg>',
    filter: '<svg viewBox="0 0 24 24"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/></svg>',
    pick: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6M4 20l9-9M12 6l6 6-3 1-4-4z"/></svg>'
  };

  /* ---------- state ---------- */
  const DEF_SETTINGS = {theme: "dark", floatNav: false, newTab: false, win: false, notify: true, sound: true};
  const S = {
    get name() { try { return localStorage.getItem("eag.name") || ""; } catch (e) { return ""; } },
    set name(v) { try { localStorage.setItem("eag.name", v); } catch (e) {} },
    get sel() { const s = load("nexus.ver", null); return s && findVersion(s.id) ? s : {id: "1.8.8", build: "WASM"}; },
    set sel(v) { save("nexus.ver", v); },
    get settings() { return Object.assign({}, DEF_SETTINGS, load("nexus.settings", {})); },
    set settings(v) { save("nexus.settings", v); },
    vset(id) { return Object.assign({build: "", join: "", newTab: null}, (load("nexus.vset", {}))[id] || {}); },
    setVset(id, patch) { const all = load("nexus.vset", {}); all[id] = Object.assign(S.vset(id), patch); save("nexus.vset", all); }
  };
  /* Light or dark (Settings > Appearance). The colours are in css/nexus.css; a small script in launcher.html's head does
     this first, so the page never shows in the wrong one. */
  const paintTheme = () => {
    const light = S.settings.theme === "light";
    document.documentElement.classList.toggle("light", light);
    $('meta[name="theme-color"]').content = light ? "#f9ddc1" : "#0b090d";
  };
  /* the sidebar, or only its buttons floating over the page (Settings > Appearance, also done in launcher.html's head) */
  const paintNav = () => { document.documentElement.classList.toggle("float-nav", !!S.settings.floatNav); moveRailHl(true); };
  addEventListener("storage", e => { if (e.key === "nexus.settings") { paintTheme(); paintNav(); } });
  const buildOf = (v, label) => v.builds.find(b => b.label === label) || v.builds[0];
  /* a saved version id as people know it: "26.4", "Resent Client" */
  const verName = id => (findVersion(id) || {short: id}).short;
  const verLabel = (v, b) => [b.label, v.id].filter(Boolean).join(" · ");

  /* ---------- toast / notifications ---------- */
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); }
  function notify(t, s) {
    const list = load("nexus.notifs", []);
    list.unshift({t, s, at: Date.now(), read: false});
    save("nexus.notifs", list.slice(0, 30));
    paintBell();
  }
  function paintBell() { $("#bellDot").hidden = !load("nexus.notifs", []).some(n => !n.read); }
  if (!localStorage.getItem("nexus.notifs")) save("nexus.notifs", [
    {t: "Welcome to Eaglercraft Nexus", s: "Pick a version, set your skin in the Locker, and press Launch.", at: Date.now(), read: false},
    {t: "Eaglercraft 26.4.1 is ready", s: "The newest Eaglercraft update plays right in Nexus.", at: Date.now() - 1000, read: false}
  ]);

  /* ---------- skin heads ---------- */
  const imgCache = new Map();
  function loadImg(src) {
    if (!imgCache.has(src)) imgCache.set(src, new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = no; i.src = src; }));
    return imgCache.get(src);
  }
  async function drawHead(cv, src) {
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; cv.width = cv.height = 8;
    try {
      const img = await loadImg(src || "images/skins/steve.png");
      g.clearRect(0, 0, 8, 8); g.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8); g.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
    } catch (e) { g.fillStyle = "#3a3340"; g.fillRect(0, 0, 8, 8); }
  }
  const mySkin = () => { const r = window.FSkins && FSkins.saved(); return r ? r.png : "images/skins/steve.png"; };
  function paintMe() {
    $("#helloName").textContent = S.name || "Player";
    drawHead($("#helloHead"), mySkin());
    drawHead($("#pbHead"), mySkin());
    $("#pbMe").textContent = $("#hsTag").textContent = S.name || "Player";
  }
  /* a friend's face (js/friends.js); if there isn't one, Steve's instead */
  window.N_headFail = img => { const c = document.createElement("canvas"); c.className = img.className; img.replaceWith(c); drawHead(c, "images/skins/steve.png"); };
  /* this player's own face as a tiny picture, for their friends */
  window.N_face = async () => { const c = document.createElement("canvas"); await drawHead(c, mySkin()); return c.toDataURL("image/png"); };

  /* ---------- username ---------- */
  const cleanName = s => (s || "").trim();
  function nameError(n) {
    if (n.length < 3) return "Usernames need at least 3 characters.";
    if (n.length > 16) return "Usernames can be 16 characters at most.";
    if (!/^[A-Za-z0-9_]+$/.test(n)) return "Use only letters, numbers and _ (no spaces).";
    return "";
  }
  /* say: where a problem is shown */
  async function setName(n, say = toast) {
    const err = nameError(n); if (err) { say(err); return false; }
    /* signed in, a username can belong to one account only (js/friends.js) */
    if (signedIn()) try { await NFriends.rename(n); } catch (e) { say(e.message); return false; }
    S.name = n;
    if (signedIn() && NFriends.state !== "ready") NFriends.refresh();
    /* every game profile on this address follows the new name (js/skins.js) */
    try { await FSkins.ready; await FSkins.syncNames(true); await FSkins.syncAll(); } catch (e) { console.warn(e); }
    paintMe(); window.dispatchEvent(new Event("nexus:profile"));
    return true;
  }
  function renameDialog() {
    const box = openModal(`<div class="up-pop" style="width:min(460px,100%);flex-direction:column;gap:14px">
      <button class="modal-x" data-close>${ICON.x}</button>
      <h2 style="margin:0;font-size:24px">Change username</h2>
      <p class="muted" style="margin:0">Every version in Nexus plays as this name.</p>
      <div class="up-f"><input type="text" id="rnIn" maxlength="16" value="${esc(S.name)}" spellcheck="false" autocomplete="off"></div>
      <div style="display:flex;justify-content:flex-end"><button class="btn btn-green" id="rnGo">Save</button></div></div>`);
    const go = async () => { if (await setName(cleanName($("#rnIn", box).value))) { closeModal(); toast("Username saved"); } };
    $("#rnGo", box).onclick = go; $("#rnIn", box).onkeydown = e => { if (e.key === "Enter") go(); };
    setTimeout(() => $("#rnIn", box).select(), 30);
  }

  /* ---------- accounts (js/account.js) ---------- */
  const ACC = () => window.NX_ACCOUNT || null;
  /* waits for the account's name and skin to land in this browser after signing in (or for the page to reload with them) */
  const synced = () => new Promise(ok => { const t = setTimeout(ok, 9000); addEventListener("nexus:synced", () => { clearTimeout(t); ok(); }, {once: true}); });
  const GOOGLE = '<svg viewBox="0 0 24 24" class="g"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/></svg>';
  /* the create-account / sign-in form, used on the first-run page and in Settings.
     mode "up" or "in"; done() runs once signed in and the account's name and skin are in this browser. */
  function authForm(host, mode, {done, back, wide}) {
    const paint = () => {
      const up = mode === "up";
      host.innerHTML = `<div class="auth${wide ? " wide" : ""}">
        <h2>${up ? "Create your account" : "Sign in"}</h2>
        <p class="muted">${up ? "Your username and skin follow you to every device you sign in on. Works with Feather Launcher accounts too." : "Use your Nexus or Feather Launcher account."}</p>
        <label class="login-field"><span>Email</span><input id="auE" type="email" autocomplete="email" spellcheck="false" placeholder="you@example.com"></label>
        <label class="login-field"><span>Password</span><input id="auP" type="password" autocomplete="${up ? "new-password" : "current-password"}" placeholder="${up ? "At least 6 characters" : ""}"></label>
        <p class="login-err" id="auErr"></p>
        <button class="btn-white" id="auGo" type="button">${up ? "Create account" : "Sign in"}</button>
        ${up ? "" : `<button class="lg-link" id="auForgot" type="button">Forgot password?</button>`}
        <div class="auth-or"><i></i>or<i></i></div>
        <button class="btn-dark" id="auG" type="button">${GOOGLE}Continue with Google</button>
        <p class="auth-sw">${up ? `Already have an account? <button class="lg-link" id="auSw" type="button">Sign in</button>` : `New here? <button class="lg-link" id="auSw" type="button">Create an account</button>`}</p>
        ${back ? `<button class="lg-link lg-back" id="auBack" type="button">← Back</button>` : ""}
      </div>`;
      const err = t => { $("#auErr", host).textContent = t || ""; };
      const busy = on => $$("button,input", host).forEach(b => b.disabled = on);
      const run = async fn => {
        const a = ACC(); if (!a) { err("Accounts couldn't load. Turn off your ad blocker for this site and reload."); return; }
        err(""); busy(true);
        try { await fn(a); await synced(); await done(a.user); }
        catch (e) { err(e.nice ? e.message : "Something went wrong. Try again."); console.warn(e); }
        finally { if (host.isConnected) busy(false); }
      };
      const go = () => {
        const em = $("#auE", host).value, pw = $("#auP", host).value;
        if (!/^\S+@\S+\.\S+$/.test(em.trim())) { err("Type your email."); return; }
        if (!pw) { err("Type a password."); return; }
        run(a => up ? a.signUp(em, pw) : a.signIn(em, pw));
      };
      $("#auGo", host).onclick = go;
      $$("input", host).forEach(i => i.onkeydown = e => { if (e.key === "Enter") go(); });
      $("#auG", host).onclick = () => run(a => a.google());
      $("#auSw", host).onclick = () => { mode = up ? "in" : "up"; paint(); };
      if ($("#auForgot", host)) $("#auForgot", host).onclick = async () => {
        const em = $("#auE", host).value.trim(), a = ACC();
        if (!/^\S+@\S+\.\S+$/.test(em)) { err("Type your email first, then press Forgot password."); return; }
        try { await a.reset(em); err(""); toast("Password reset email sent to " + em); } catch (e) { err(e.nice ? e.message : "Couldn't send the email."); }
      };
      if (back) $("#auBack", host).onclick = back;
      setTimeout(() => { const e = $("#auE", host); if (e) e.focus(); }, 30);
    };
    paint();
  }

  const signedIn = () => !!(ACC() && ACC().user);
  /* the account form in a popup (Settings, and the Friends / Messages sign-in prompts) */
  function authModal(mode, after) {
    const box = openModal(`<div class="up-pop auth-pop"><button class="modal-x" data-close>${ICON.x}</button><div id="auHost"></div></div>`);
    authForm($("#auHost", box), mode, {wide: true, done: () => { closeModal(); paintMe(); toast(mode === "up" ? "Account created" : "Signed in"); if (after) after(); }});
  }
  /* what Friends and Messages show to someone who isn't signed in */
  const LOCK_ICON = '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
  const lockNote = what => `<div class="side-note lock-note">${LOCK_ICON}Sign in to use ${what}<small>${what === "Messages" ? "Chat with your friends once you have a Nexus account." : "Add friends and chat with them once you have a Nexus account."}</small>
    <span class="lock-btns"><button type="button" class="btn btn-acc" data-auth="in">Sign in</button><button type="button" class="btn" data-auth="up">Create account</button></span></div>`;
  document.addEventListener("click", e => { const b = e.target.closest(".lock-note [data-auth]"); if (b) authModal(b.dataset.auth); });
  addEventListener("nexus:account", () => { paintFriends(); if (location.hash.startsWith("#messages")) paintRelay(); });
  /* friends, requests or messages changed */
  let toldName = "";
  addEventListener("nexus:friends", () => {
    paintFriends(); if (location.hash.startsWith("#messages")) paintRelay();
    $("#rlDot").hidden = $("#frDot").hidden = !NFriends.unread && !NFriends.requests.length;
    if (NFriends.why && NFriends.why !== toldName && S.name) { toldName = NFriends.why; toast(NFriends.why); }
  });
  /* what Friends and Messages show while friends can't be used; "" when they can */
  function friendsNote(what) {
    if (!signedIn()) return ACC() && !ACC().ready ? note("Loading…") : lockNote(what);
    const st = NFriends.state;
    if (st === "ready") return "";
    if (st === "name") return note("Pick your username", NFriends.why, `<button type="button" class="btn btn-acc" data-rename>Pick a username</button>`);
    if (st === "setup") return note("Friends aren't switched on yet", "Try again a bit later.");
    if (st === "error") return note("Friends couldn't load", "Check your internet, or turn off your ad blocker for this site.", `<button type="button" class="btn" data-refriend>Try again</button>`);
    return note("Loading…");
  }
  addEventListener("nexus:activity", () => { paintFriends(); if (location.hash.startsWith("#messages")) paintRelay(); });
  const note = (t, small, btn) => `<div class="side-note lock-note">${esc(t)}${small ? `<small>${esc(small)}</small>` : ""}${btn ? `<span class="lock-btns">${btn}</span>` : ""}</div>`;
  document.addEventListener("click", e => { if (e.target.closest("[data-rename]")) renameDialog(); if (e.target.closest("[data-refriend]")) NFriends.refresh(); });

  /* ---------- first run: pick a username, then create an account, sign in, or skip ----------
     A typed username is only saved at the end (skipped, or signed in and nobody else has it), so leaving halfway shows
     this page again. Until then it's kept for this tab, because signing in can reload the page (js/account.js). */
  const TYPED = "nexus.typedName";
  const typedName = () => { try { return sessionStorage.getItem(TYPED) || ""; } catch (e) { return ""; } };
  const keepTyped = n => { try { sessionStorage.setItem(TYPED, n); } catch (e) {} };
  function firstRun() {
    if (S.name) return;
    const signIn = asked() === "signin"; if (signIn) asked(true);
    $("#login").hidden = false;
    $("#loginName").value = typedName();
    const step = id => { $("#lgName").hidden = id !== "name"; $("#lgAuth").hidden = id !== "auth"; };
    const say = (t, info) => { $("#loginErr").classList.toggle("info", !!info); $("#loginErr").textContent = t; };
    const finish = () => { keepTyped(""); $("#login").hidden = true; paintMe(); paintHome(); if (!openAsked() && window.NImport) NImport.maybeAsk(); };
    const valid = () => {
      const n = cleanName($("#loginName").value), err = nameError(n);
      say(err); if (err) { $("#loginName").focus(); return ""; }
      keepTyped(n); return n;
    };
    /* the last step: save the username. Signed in, that fails when another account has it. */
    let busy = false;
    const save = async () => {
      if (busy) return;
      const n = valid(); if (!n) return;
      const btns = $$("#lgName button"); busy = true; btns.forEach(b => b.disabled = true);
      try {
        if (await setName(n, t => say(signedIn() ? "You're signed in. " + t : t))) { finish(); toast((signedIn() ? "You're signed in. Welcome, " : "Welcome, ") + n + "!"); }
        else $("#loginName").focus();
      } finally { busy = false; btns.forEach(b => b.disabled = false); }
    };
    /* signed in, but the account has no username yet: use the one typed before, or ask for one */
    const signedInStep = () => {
      step("name");
      $("#lgCreate").hidden = $("#lgSignIn").hidden = true;
      $("#loginGo").className = "btn-white"; $("#loginGo").textContent = "Continue";
      if (cleanName($("#loginName").value)) return save();
      const u = ACC().user;
      say("You're signed in" + (u && u.email ? " as " + u.email : "") + ". Now pick your username.", true);
      $("#loginName").focus();
    };
    const toAuth = mode => {
      if (signedIn()) return signedInStep();
      step("auth");
      authForm($("#lgAuth"), mode, {
        back: () => step("name"),
        done: () => { if (!S.name) return signedInStep(); finish(); toast("Signed in as " + S.name); }
      });
    };
    /* skipping still needs a username, it just doesn't make an account */
    $("#loginGo").onclick = save;
    $("#lgCreate").onclick = () => { if (valid()) toAuth("up"); };
    /* signing in: a typed name is used only if the account doesn't have one already */
    $("#lgSignIn").onclick = () => {
      if (!cleanName($("#loginName").value)) { keepTyped(""); say(""); toAuth("in"); }
      else if (valid()) toAuth("in");
    };
    $("#loginName").onkeydown = e => { if (e.key === "Enter") $("#loginGo").click(); };
    /* already signed in when the page opened (or reloaded after signing in) */
    addEventListener("nexus:synced", () => { if (!S.name && signedIn() && !$("#lgName").hidden && !$("#lgCreate").hidden) signedInStep(); });
    if (signIn) toAuth("in"); else setTimeout(() => $("#loginName").focus(), 50);
  }
  /* what the welcome page (js/welcome.js) asked to open here: "signin", "account", "report" or "install". Read once per ask. */
  function asked(clear) { try { const a = sessionStorage.getItem("nexus.open") || ""; if (clear) sessionStorage.removeItem("nexus.open"); return a; } catch (e) { return ""; } }
  function openAsked() {
    const a = asked(true);
    if (a === "report") { NFeedback.open(); return true; }
    if (a === "install") { NInstall.open(); return true; }
    if (a !== "signin" && a !== "account") return false;
    const go = () => { if (ACC() && ACC().ready) { removeEventListener("nexus:account", go); if (!$("#scrim").hidden) return; if (!signedIn()) authModal("in"); else if (a === "account") appSettings("account"); } };
    addEventListener("nexus:account", go); go();
    return true;
  }

  /* ---------- modal ---------- */
  /* smooth: it fades and grows in, and closes the same way (a version's settings, and Settings) */
  function openModal(html, smooth) {
    const s = $("#scrim"); s.innerHTML = html; s.classList.toggle("smooth", !!smooth); s.hidden = false;
    s.onclick = e => { if (e.target === s || e.target.closest("[data-close]")) closeModal(); };
    return s.firstElementChild;
  }
  function closeModal() {
    const s = $("#scrim");
    if (s.classList.contains("smooth") && !s.hidden) {
      /* closed right away for everything else: an empty #scrim takes its place, and the old one only stays to fade out */
      const next = s.cloneNode(false); next.hidden = true; next.classList.remove("smooth");
      s.removeAttribute("id"); s.onclick = null; s.inert = true; s.classList.add("bye"); s.before(next);
      setTimeout(() => s.remove(), 200);
    } else { s.hidden = true; s.innerHTML = ""; }
    window.dispatchEvent(new Event("nexus:modalclose"));
  }
  addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#scrim").hidden) closeModal(); else if (friendsOpen && !$(".pop:not([hidden]),.notif")) openFriends(false); closePops(); } });
  function closePops() { $$(".pop").forEach(p => { if (!p.closest("#scrim")) { if (p.dataset.temp) p.remove(); else p.hidden = true; } }); const n = $(".notif"); if (n) n.remove(); }
  document.addEventListener("pointerdown", e => { if (!e.target.closest(".pop,.notif,[aria-haspopup],#bellBtn")) closePops(); });

  /* ---------- router ---------- */
  const VIEWS = ["home", "versions", "locker", "messages", "servers", "gallery", "play"];
  const SIDE = {home: "home", gallery: "gallery"};
  function route() {
    closePops();
    if (/^#relay(\/|$)/.test(location.hash)) history.replaceState(history.state, "", "#messages" + location.hash.slice(6)); /* Messages' old address */
    let [v, sub, fam] = location.hash.slice(1).split("/");
    if (v === "clients") { v = "versions"; sub = "modded"; } /* the clients' old address */
    v = v || "home";
    if (!VIEWS.includes(v)) v = "home";
    if (v === "play" && !(window.NGame && NGame.running())) { location.replace("#home"); return; }
    $$(".view").forEach(s => s.classList.toggle("on", s.dataset.view === v));
    $$(".rail-nav [data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === v));
    moveRailHl();
    friendsOpen = false;
    showSide(v);
    $("#topGame").hidden = !(window.NGame && NGame.running()) || v === "play";
    if (v === "versions") setType(VTYPES[sub] ? sub : vtype, fam);
    if (v === "servers") showServer(sub);
    if (v === "gallery") paintGallery();
    if (v === "messages") paintRelay();
    if (v === "home") paintHome();
    if (v !== "versions" || lastView !== v) window.dispatchEvent(new CustomEvent("nexus:view", {detail: v})); /* its own pages aren't new views */
    lastView = v;
  }
  let lastView = "";
  addEventListener("hashchange", route);

  /* the right column: the gallery's filters, or on Home the friends list once the Friends button is pressed.
     It's closed again each time Home opens. */
  let friendsOpen = false;
  function showSide(v) {
    const pane = v === "home" && !friendsOpen ? "" : SIDE[v];
    $("#win").classList.toggle("no-side", !pane);
    $("#win").classList.toggle("fr-open", pane === "home");
    $$(".side-pane").forEach(p => p.classList.toggle("on", p.dataset.side === pane));
    $("#frOpen").hidden = v !== "home" || friendsOpen;
    $("#win").classList.toggle("at-home", v === "home");
  }
  function openFriends(on) {
    friendsOpen = on; showSide("home");
    if (on) NActivity.look();
    $(on ? "#frClose" : "#frOpen").focus({preventScroll: true});
  }
  $("#frOpen").onclick = () => openFriends(true);
  $("#frClose").onclick = () => openFriends(false);

  /* the purple highlight behind the current page's sidebar button slides to the new one */
  function moveRailHl(instant) {
    const hl = $("#railHl"), on = $(".rail-nav .on");
    if (!hl) return;
    if (!on) { hl.style.opacity = "0"; return; }
    const jump = instant || !hl.dataset.placed;
    if (jump) hl.style.transition = "none";
    hl.style.transform = "translate(" + on.offsetLeft + "px, " + on.offsetTop + "px)";
    hl.style.opacity = "1";
    if (jump) { hl.dataset.placed = "1"; hl.getBoundingClientRect(); hl.style.transition = ""; }
  }
  addEventListener("resize", () => moveRailHl(true));

  /* ---------- window controls ---------- */

  /* ---------- online / offline ---------- */
  function paintNet() {
    const on = navigator.onLine;
    $("#topNet").classList.toggle("off", !on); $("#topNet b").textContent = on ? "Online" : "Offline";
    $("#offBar").hidden = on;
    $("#launchBox").classList.toggle("off", !on && !(window.NGame && NGame.downloading()));
    paintFriends();
  }
  addEventListener("online", paintNet); addEventListener("offline", paintNet);
  $("#offHelp").onclick = e => { e.preventDefault(); openModal(`<div class="up-pop" style="width:min(520px,100%);flex-direction:column;gap:10px"><button class="modal-x" data-close>${ICON.x}</button>
    <h2 style="margin:0;font-size:24px">Playing offline</h2>
    <p class="muted" style="margin:0;line-height:1.5">Versions you've launched before usually still start from your browser's cache. To download a new version, check your Wi-Fi, turn off any VPN or school filter that blocks this site, then reload Nexus.</p></div>`); };

  /* ================= HOME ================= */
  function paintHome() {
    paintMe();
    const st = load("nexus.stats", {total: 0, last: null});
    const lv = st.last && findVersion(st.last.id);
    const hrs = st.total / 3600000;
    $("#helloStats").innerHTML = (lv ? `Last played: <b>${esc(lv.name)}</b> · ${ago(st.last.at)}` : "Last played: <b>nothing yet</b>") +
      `<br>Total playtime: <b>${hrs >= 1 ? Math.floor(hrs).toLocaleString() + "h" : Math.round(st.total / 60000) + "m"}</b>`;
    paintLaunch(); paintCard(); paintNews(); paintFriends();
  }
  /* "Lunar 1.8.8": the client's name has the Minecraft version in it, or gets it here ("26.2 · Shaders" is only 26.2) */
  const titleOf = v => { const n = v.name.replace(/^EaglercraftX /, "Eaglercraft "), mc = (/\d+(\.\d+)+/.exec(v.ver) || [""])[0]; return !mc || n.includes(mc) ? n : n + " " + mc; };
  /* a name longer than about "Lunar 1.8.8" gets smaller (.hh-t in the CSS): 53 is Launch's width there */
  function fitName() {
    const n = $("#hhName"), w = $(".launch-wrap").offsetWidth;
    n.style.removeProperty("--fit");
    if (w && n.offsetWidth) n.style.setProperty("--fit", Math.min(1, w / 53 * 100 / n.offsetWidth));
    n.parentNode.classList.toggle("low", /[gjpqy]/.test(n.textContent)); /* those letters would touch Launch */
  }
  document.fonts.ready.then(fitName); addEventListener("resize", () => requestAnimationFrame(fitName));
  function paintLaunch() {
    if (window.NGame && NGame.downloading()) return;
    const s = S.sel, v = findVersion(s.id), b = buildOf(v, s.build);
    $("#launchT").textContent = NGame && NGame.running() ? "Playing" : "Launch";
    $("#hhName").textContent = titleOf(v);
    $("#hhBuild").textContent = b.label;
    const mb = $("#homeMods"); mb.disabled = !(v.lua || v.live); /* only on for the versions whose Mods tab can add mods */
    mb.title = mb.disabled ? "This version can't use mods" : "";
    countMods(v);
    fitName();
  }
  /* how many of its mods are on. They can be changed in the game too, so it's counted again whenever Home is opened */
  async function countMods(v) {
    const b = $("#homeMods"), n = $("#homeModsN"); let c = 0;
    if (b.dataset.id !== v.id) { b.dataset.id = v.id; n.hidden = true; }
    try { c = v.lua ? await NLua.count(v) : v.live ? await NJava.count(v) : 0; } catch (e) { console.warn("[mods]", e); }
    if (b.dataset.id !== v.id) return;
    n.textContent = c; n.hidden = !c; b.setAttribute("aria-label", c ? `Mods, ${c} on` : "Mods");
  }
  const recount = () => { if ($(".view-home").classList.contains("on")) countMods(findVersion(S.sel.id)); };
  addEventListener("nexus:mods", recount); addEventListener("focus", recount); addEventListener("hashchange", () => setTimeout(recount, 50));
  $("#launchBtn").onclick = () => {
    if (NGame.downloading() || NGame.running()) { NGame.show(); return; }
    const s = S.sel; NGame.launch(s.id, s.build);
  };
  $("#launchCancel").onclick = () => NGame.cancel();
  $("#homeMods").onclick = () => versionSettings(S.sel.id, "mods");
  $("#helloMe").onclick = () => { const p = $("#helloPop"); p.hidden = !p.hidden; };
  $("#helloPop").onclick = e => { if (e.target.closest("[data-act=rename]")) { $("#helloPop").hidden = true; renameDialog(); } else $("#helloPop").hidden = true; };

  /* ---------- the Singleplayer / Multiplayer card ----------
     Singleplayer has the world played last, Multiplayer the server played on last, or a button to the Servers page until
     there is one. The small icons at the bottom put another one in the card, and clicking that one again goes back. */
  const CARD = "nexus.card", SERVED = "nexus.servers";
  let cardTab = load(CARD, "multi") === "single" ? "single" : "multi", cardPick = "", cardRun = 0;
  /* the servers joined last: {addr, name, at} */
  function joined(addr, name) {
    const same = a => serverKey({address: a}) === serverKey({address: addr}), old = load(SERVED, []), was = old.find(x => same(x.addr));
    save(SERVED, [{addr, name: name || (was && was.name) || "", at: Date.now()}, ...old.filter(x => !same(x.addr))].slice(0, 8));
  }
  /* and the ones joined inside a game (js/ingame.js says so) */
  try {
    let lastAddr = "";
    new BroadcastChannel("nexus-game").addEventListener("message", e => {
      const m = e.data || {}, addr = m.at === "server" && /^wss?:\/\//i.test(m.addr || "") ? m.addr : "";
      if (addr && addr !== lastAddr) joined(addr);
      if (m.at) lastAddr = addr;
    });
  } catch (e) {}
  /* ---------- the worlds on this device ----------
     js/fworlds.js reads them from the games' own storage. Some versions keep theirs where it can't look, and several share one
     storage, so js/ingame.js also says which world was opened in which version: WORLDS, [{id, build, world, at, seen}] (seen: found
     in the storage too, so when it isn't there any more it was deleted). A game can't be told to open a world by itself: Play
     opens its version. */
  const WORLDS = "nexus.worlds", PICS = "nexus.worldpics", DBS = [[/oneeight/, "chromium-1.8.8"], [/onetwelve/, "chromium-1.12.2"], [/1161/, "1.16.1"], [/lunar188/, "lunar-1.8.8"], [/_26_4$/, "26.4.1"]];
  try {
    const last = new Map();
    new BroadcastChannel("nexus-game").addEventListener("message", e => {
      const m = e.data || {}; if (!m.key || m.at === last.get(m.key)) return;
      last.set(m.key, m.at); if (m.at !== "world") return;
      const g = NActivity.byPath(m.path || ""); if (!g) return;
      const world = String(m.world || "").slice(0, 80);
      save(WORLDS, [{id: g.game, build: g.build, world, at: Date.now()}, ...load(WORLDS, []).filter(x => x.id !== g.game || x.world !== world)].slice(0, 30));
      if (!world) { const all = load(PICS, {}); delete all[g.game + "|"]; save(PICS, all); }
    });
    /* and a picture of it, taken in the game: {"version|world": a small jpeg}. 1.12.2 and 1.20.6 don't say
       which world it is ("1.12.2|"): findWorlds gives that one to the world that was saved after it was opened */
    new BroadcastChannel("nexus-worldpic").addEventListener("message", e => {
      const m = e.data || {}, g = NActivity.byPath(m.path || ""); if (!g || !/^data:image\/jpeg;base64,[\w+/=]{1,60000}$/.test(m.pic || "")) return;
      const k = g.game + "|" + String(m.world || "").slice(0, 80), all = load(PICS, {}); delete all[k];
      save(PICS, Object.fromEntries([[k, m.pic], ...Object.entries(all)].slice(0, 30)));
      if (!document.hidden && cardTab === "single") paintCard();
    });
  } catch (e) {}
  const mcOf = v => (/^[\d.]+/.exec(v.ver || v.id) || [""])[0];
  function gameOf(w, marks) {
    const own = DBS.find(d => d[0].test(w.db)); if (own) return findVersion(own[1]);
    const inDb = (/Filesystem_(\d+)_(\d+)(?:_(\d+))?/.exec(w.db) || []).slice(1).filter(Boolean).join("."), mc = findVersion(w.version) ? w.version : inDb;
    /* the client that was played with that Minecraft version, when it isn't a plain one */
    const was = marks.concat(load("nexus.recent", [])).map(r => findVersion(r.id)).find(v => v && mcOf(v) === mc);
    return was || findVersion(mc);
  }
  let worldList = null;
  async function findWorlds() {
    const marks = load(WORLDS, []).filter(r => findVersion(r.id)), out = [], used = new Set(), pics = load(PICS, {});
    for (const w of await FWorlds.list()) {
      const mark = marks.find(r => !used.has(r) && (r.world === w.folder || r.world === w.name) && (!w.version || mcOf(findVersion(r.id)) === w.version));
      const v = mark ? findVersion(mark.id) : gameOf(w, marks); if (!v) continue;
      if (mark) { used.add(mark); mark.seen = true; }
      const un = marks.find(r => r.id === v.id && !r.world), k = v.id + "|";
      if (un && pics[k] && w.played >= un.at) { pics[k + w.folder] = pics[k]; delete pics[k]; save(PICS, pics); }
      out.push({key: w.id, name: w.name, id: v.id, build: mark ? mark.build : "", at: Math.max(w.played, mark ? mark.at : 0), icon: w.icon ? URL.createObjectURL(w.icon) : "", pic: pics[v.id + "|" + w.folder] || pics[v.id + "|" + w.name]});
    }
    const keep = marks.filter(r => r.world && (used.has(r) || !r.seen)); save(WORLDS, keep.concat(marks.filter(r => !r.world)));
    for (const r of keep) if (!used.has(r)) out.push({key: r.id + "|" + r.world, name: r.world, id: r.id, build: r.build, at: r.at, icon: "", pic: pics[r.id + "|" + r.world]});
    for (const w of worldList || []) if (w.icon) URL.revokeObjectURL(w.icon);
    return worldList = out.sort((a, b) => b.at - a.at);
  }
  const worldItem = w => { const v = findVersion(w.id), build = w.build || S.vset(w.id).build; return {key: w.key, name: w.name, at: w.at,
    icon: w.icon ? `<img class="px" src="${w.icon}" alt="">` : `<img src="${w.pic ? esc(w.pic) : v.img}" alt="" ${!w.pic && /clients\//.test(v.img) ? 'class="cl"' : ""}>`, /* its own picture, one taken in the game, or the version's */
    sub: [titleOf(v).replace(/^Eaglercraft /, ""), w.at ? "Played " + ago(w.at) : ""].filter(Boolean).map(esc).join(" · "),
    go: () => { const b = buildOf(v, build).label; S.sel = {id: v.id, build: b}; paintLaunch(); NGame.launch(v.id, b); }}; };
  function allWorlds() {
    const box = openModal(`<div class="up-pop add-pop wl"><button class="modal-x" data-close aria-label="Close">${ICON.x}</button><h2>Your worlds</h2><p class="muted">Play opens the world's version. Then pick the world in Singleplayer.</p><div class="wl-l"></div></div>`);
    const items = (worldList || []).map(worldItem);
    $(".wl-l", box).innerHTML = items.map((w, i) => `<div class="fr"><span class="av">${w.icon}</span><span class="who"><b>${esc(w.name)}</b><small>${w.sub.replace("Played ", "")}</small></span><button type="button" class="btn btn-acc" data-i="${i}">Play</button></div>`).join("");
    $(".wl-l", box).onclick = e => { const b = e.target.closest("[data-i]"); if (b) { closeModal(); items[b.dataset.i].go(); } };
  }
  $("#pcAll").addEventListener("click", e => { if (cardTab === "single") { e.preventDefault(); allWorlds(); } });
  const hostOf = a => { try { return new URL(a).hostname; } catch (e) { return a; } };
  /* how many are playing there, from the server itself (the list's numbers can be hours old). null: no answer. Kept for a minute */
  const counts = new Map();
  function playing(addr) {
    const was = counts.get(addr); if (was && Date.now() - was.at < 60000) return was.n;
    const n = askServer(addr).then(r => r ? r.online : null); counts.set(addr, {at: Date.now(), n}); return n;
  }
  async function paintCard() {
    const run = ++cardRun, tab = cardTab, multi = tab === "multi";
    $("#pcTabs").classList.toggle("r", multi);
    $$("#pcTabs [data-t]").forEach(b => { const on = b.dataset.t === tab; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    $("#pcBody").setAttribute("aria-labelledby", "pcT-" + tab);
    $("#pcAll").href = multi ? "#servers" : "#home"; $("#pcAll").setAttribute("aria-label", multi ? "All servers" : "All worlds"); $("#pcAll").hidden = false;
    /* each: {key, name, icon (html), sub (html), go: what the button does, btn: its text (Play), ask: the server to ask how many are playing} */
    let items, first, title = "Recent";
    if (multi) {
      const face = s => s.icon ? serverIcon(s) : `<em>${esc((s.name || "?")[0].toUpperCase())}</em>`;
      const item = (addr, name, s) => ({key: addr, name: (s && s.name) || name || hostOf(addr), icon: face(s || {name: name || hostOf(addr)}),
        sub: "", ask: addr, go: () => joinServer(addr, (s && s.name) || name || hostOf(addr))});
      const show = all => {
        const of = a => all.find(s => serverKey(s) === serverKey({address: a}));
        items = load(SERVED, []).slice(0, 3).map(x => item(x.addr, x.name, of(x.addr)));
        if (!items.length) { title = "Popular"; items = all.slice(0, 3).map(s => item(s.address, s.name, s)); }
        first = title === "Recent" ? items[0] : {name: "No server yet", icon: ICON.rack, sub: "The last one you play on shows up here", btn: "Find a server", go: () => { location.hash = "#servers"; }};
      };
      show(servers || []); fill();
      if (servers) return;
      const all = await getServers(); if (run !== cardRun) return;
      show(all);
    } else {
      const show = () => {
        items = (worldList || []).slice(0, 3).map(worldItem); $("#pcAll").hidden = !items.length;
        first = items[0] || {name: worldList ? "No world yet" : "Your worlds", icon: '<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/></svg>', sub: worldList ? "The worlds you play show up here" : "", btn: "Play",
          go: () => NGame.launch(S.sel.id, S.sel.build)};
      };
      show(); fill();
      try { await findWorlds(); } catch (e) { console.warn("[worlds]", e); worldList = worldList || []; }
      if (run !== cardRun) return;
      show();
    }
    fill();
    function fill() {
      const it = items.find(x => x.key === cardPick) || first;
      $("#pcIcon").innerHTML = it.icon; $("#pcName").textContent = it.name; $("#pcSub").innerHTML = it.sub;
      const go = $("#pcGo"); go.textContent = it.btn || "Play"; go.onclick = it.go;
      if (it.ask) playing(it.ask).then(n => { if (run === cardRun && n !== null) $("#pcSub").innerHTML = `<i></i>${n.toLocaleString()} playing now`; });
      $("#pcRecT").textContent = items.length ? title : "";
      $("#pcRecent").innerHTML = items.map(x => `<button type="button" data-k="${esc(x.key)}" title="${esc(x.name)}" aria-label="${esc(x.name)}" aria-pressed="${x === it || x.key === it.key}">${x.icon}</button>`).join("");
      [$("#pcIcon"), $("#pcRecent")].forEach(iconFallback);
    }
  }
  const cardTo = t => { cardTab = t; cardPick = ""; save(CARD, t); paintCard(); };
  $("#pcTabs").onclick = e => { const b = e.target.closest("[data-t]"); if (b) cardTo(b.dataset.t); };
  $("#pcTabs").onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { cardTo(cardTab === "multi" ? "single" : "multi"); $("#pcT-" + cardTab).focus(); } };
  $("#pcRecent").onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k; cardPick = cardPick === k ? "" : k; paintCard(); const n = $$("#pcRecent [data-k]").find(x => x.dataset.k === k); if (n) n.focus({preventScroll: true}); };

  /* the busiest Eaglercraft servers right now (same list Feather Launcher keeps up to date) */
  let servers = null;
  async function getServers() {
    if (servers) return servers;
    for (const u of [NEXUS_GAME_HOST + "featherlauncher/data/servers.json", "data/servers.json"]) {
      try { const r = await fetch(u, {cache: "no-cache"}); if (!r.ok) continue; const d = await r.json(); servers = (d.servers || []).filter(s => s.online !== false && /^wss?:\/\//.test(s.address || "")); servers.updated = d.updated; return servers; } catch (e) {}
    }
    return servers = [];
  }
  const serverIcon = s => s.icon ? `<img src="${esc(s.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ICON.rack;
  /* an icon that doesn't load becomes the plain server icon */
  const iconFallback = box => $$("img", box).forEach(i => i.onerror = () => { i.outerHTML = ICON.rack; });
  /* joining a server: pick the version, then launch with it */
  function joinServer(addr, name) {
    const s = S.sel;
    const box = openModal(`<div class="up-pop" style="width:min(520px,100%);flex-direction:column;gap:12px"><button class="modal-x" data-close>${ICON.x}</button>
      <h2 style="margin:0;font-size:24px">Join ${esc(name)}</h2>
      <p class="muted" style="margin:0;font-size:13px">${esc(addr)}</p>
      <label class="muted" style="margin-top:8px">Play with</label>
      <select id="jnVer" aria-label="Play with">${ALL_VERSIONS.map(v => v.builds.map(b => `<option value="${esc(v.id)}|${esc(b.label)}" data-tag="${esc(b.label)}" ${v.id === s.id && b.label === buildOf(v, s.build).label ? "selected" : ""}>${esc(v.name)}</option>`).join("")).join("")}</select>
      <p class="muted" style="margin:0;font-size:12.5px">Most servers are made for 1.8.8. Some versions open the server list instead of joining straight away.</p>
      <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px"><button class="btn" id="jnCopy">${ICON.copy}Copy address</button><button class="btn btn-green" id="jnGo">Join</button></div></div>`);
    NGlide($("#jnVer", box), {tag: true});
    $("#jnCopy", box).onclick = () => { navigator.clipboard?.writeText(addr).catch(() => {}); toast("Address copied"); };
    $("#jnGo", box).onclick = () => { const [id, b] = $("#jnVer", box).value.split("|"); closeModal(); joined(addr, name); NGame.launch(id, b, {join: addr}); };
  }

  /* news feed: the first one is the big one, the others are beside it. Put new ones at the top. go: the page it opens
     (none: the changelog). img: a picture, or icon: an svg's path. */
  const NEWS = [
    {t: "Eaglercraft 26.4.1", s: "The newest version is ready to play.", tag: "New version", go: "#versions", img: "images/versions/26-4.webp"},
    {t: "Lunar 1.8.8", s: "New in Modded", go: "#versions/modded/1.8", img: "images/clients/lunar.webp"},
    {t: "Mods tab", s: "Lua and Java mods", go: "mods", icon: '<path d="M9.5 6.5a2.5 2.5 0 0 1 5 0V8H18a1 1 0 0 1 1 1v3h-1.5a2.3 2.3 0 0 0 0 4.6H19V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h3.5z"/>'},
    {t: "Changelog", s: "Nexus 1.0.0", icon: '<path d="M7 3.5h7l4 4v13H7zM14 3.5v4h4M10 12h5M10 15.5h5"/>'}
  ];
  function paintNews() {
    if ($("#news").childElementCount) return;
    const pic = n => n.img ? `<span class="nf-i"><img${/clients/.test(n.img) ? ' class="cl"' : ""} src="${esc(n.img)}" alt=""></span>` : `<span class="nf-i"><svg viewBox="0 0 24 24">${n.icon}</svg></span>`;
    const open = (n, cls, html) => n.go && n.go !== "mods" ? `<a class="${cls}" href="${esc(n.go)}">${html}</a>` : `<button type="button" class="${cls}" data-news="${n.go || "changelog"}">${html}</button>`;
    $("#news").innerHTML = open(NEWS[0], "nf-big", `<img src="${esc(NEWS[0].img)}" alt="">` + `<span class="nf-tx"><em>${esc(NEWS[0].tag)}</em><b>${esc(NEWS[0].t)}</b><small>${esc(NEWS[0].s)}</small></span>`) +
      `<div class="nf-more">${NEWS.slice(1, 4).map(n => open(n, "nf-it", pic(n) + `<span><b>${esc(n.t)}</b><small>${esc(n.s)}</small></span>`)).join("")}</div>`;
    const mods = $("#news [data-news=mods]"); if (mods) mods.onclick = () => versionSettings("26.4.1", "mods"); /* the newest version that can load them */
    $("#news [data-news=changelog]").onclick = () => { openModal(`<div class="up-pop" style="width:min(560px,100%);flex-direction:column;gap:10px"><button class="modal-x" data-close>${ICON.x}</button>
      <h2 style="margin:0;font-size:26px">Nexus 1.0.0</h2>
      <ul style="margin:0;padding-left:18px;line-height:1.7;color:var(--l-ink,#cfcad4)">
      <li>Play Eaglercraft 26.4.1, 26.4, 26.3, 26.2, 26.1.2, 1.21.11, 1.20.6, 1.19.4, 1.18.2, 1.17.1, 1.16.5, 1.16.1, 1.15.2, 1.14.4, 1.13.2, 1.12.2, 1.11.2, 1.10.2, 1.9.4 and 1.8.8.</li>
      <li>${new Set(CLIENTS.map(g => g.label)).size} modded clients: pick Modded on the Versions page.</li>
      <li>Pick WASM or JS for versions that have both.</li>
      <li>The Locker's username, skin and cape are put into most versions before they start.</li>
      <li>Crash detection with the crash log, ready to copy.</li>
      <li>Gallery for your screenshots, with filters by version and date.</li>
      <li>One-click Join for the top Eaglercraft servers.</li></ul></div>`); };
  }

  /* ================= FRIENDS =================
     The panel that the Friends button on the Home page opens. js/friends.js keeps the friends; people add each other by username. */
  let frTab = "friends";
  const faceImg = f => `<span class="av"><img src="${esc(f.face || "data:,")}" alt="" onerror="N_headFail(this)">${NActivity.of(f.id) ? '<i class="on"></i>' : ""}</span>`;
  function paintFriends() {
    const box = $("#frList"); if (!box) return;
    const F = NFriends, wait = friendsNote("Friends");
    $("#frOn").hidden = !!wait || !navigator.onLine; /* green on the Friends button: signed in and connected */
    $(".fr-find").hidden = !!wait; $("#reqDot").hidden = !!wait || !F.requests.length;
    if (wait) { box.innerHTML = wait; return; }
    if (frTab === "requests") {
      box.innerHTML = F.requests.map(f => `<div class="fr" data-id="${esc(f.id)}">${faceImg(f)}<span class="who"><b>${esc(f.name)}</b><small>Wants to be friends</small></span>
        <button type="button" class="btn btn-acc" data-fr="accept">Accept</button><button type="button" class="msg" data-fr="decline" title="Decline" aria-label="Decline ${esc(f.name)}">${ICON.x}</button></div>`).join("") +
        (F.sent.length ? `<p class="fr-sec">Sent</p>` + F.sent.map(f => `<div class="fr off" data-id="${esc(f.id)}"><span class="who"><b>${esc(f.name)}</b><small>Waiting for them to accept</small></span><button type="button" class="btn" data-fr="cancel">Cancel</button></div>`).join("") : "") ||
        `<div class="side-note" style="margin-top:60px">No friend requests<small>When someone adds your username, they show up here.</small></div>`;
      return;
    }
    const q = ($("#frSearch").value || "").trim().toLowerCase();
    const list = F.friends.filter(f => !q || f.name.toLowerCase().includes(q) || f.nick.toLowerCase().includes(q));
    const best = list.filter(f => f.pinned), rest = list.filter(f => !f.pinned);
    box.innerHTML = (list.length || !q ? "" : `<p class="muted" style="font-size:14px">No friend called “${esc(q)}”. Press the add button to send them a request.</p>`) +
      (F.friends.length || q ? "" : `<div class="side-note" style="margin-top:40px"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.6-3.6 3-5.5 6.5-5.5 1.6 0 3 .4 4 1.1M18 14v6M15 17h6"/></svg>No friends yet<small>Type a player's username above and press the add button. Yours is <b>${esc(F.name)}</b>.</small></div>`) +
      (best.length ? `<p class="fr-sec"><b>${best.length}</b> Best friends</p>` + friendRows(best) : "") +
      (rest.length ? `<p class="fr-sec"><b>${rest.length}</b> ${best.length ? "Other friends" : "Friends"}</p>` + friendRows(rest) : "");
  }
  /* online friends first, with what they're playing (js/activity.js) */
  function friendRows(list) {
    const on = f => NActivity.of(f.id) ? 1 : 0;
    return [...list].sort((a, b) => on(b) - on(a)).map(f => `<div class="fr${NActivity.joinable(f.id) ? " can" : ""}" data-id="${esc(f.id)}">${faceImg(f)}
      <span class="who"><b>${esc(f.nick || f.name)}</b><small class="${on(f) ? "g" : ""}" title="${esc(NActivity.line(f.id))}">${esc(NActivity.line(f.id))}</small></span>
      ${NActivity.joinable(f.id) ? `<button type="button" class="btn btn-green" data-fr="join">Join</button>` : ""}
      <button type="button" class="msg" data-fr="chat" title="Message" aria-label="Message ${esc(f.name)}">${ICON.chat}${f.unread ? '<em class="dot"></em>' : ""}</button>
      <button type="button" class="msg" data-fr="more" title="More" aria-label="More for ${esc(f.name)}" aria-haspopup="true">${ICON.down}</button></div>`).join("");
  }
  const frTabTo = t => { frTab = t; $$(".fr-tabs [data-ft]").forEach(x => x.classList.toggle("on", x.dataset.ft === t)); paintFriends(); };
  $$(".fr-tabs [data-ft]").forEach(b => b.onclick = () => { frTabTo(b.dataset.ft); if (frTab === "requests" && signedIn()) NFriends.refresh(); });
  $("#frSearch").oninput = () => { if (frTab !== "friends") frTabTo("friends"); else paintFriends(); };
  /* sends a request to a username; true when it worked */
  async function addFriend(name) {
    const n = name.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { toast("Type a username (3-16 letters, numbers or _) to add them"); return false; }
    try { toast(await NFriends.add(n) === "friends" ? `You and ${n} are now friends` : "Request sent to " + n); return true; }
    catch (e) { if (!e.nice) console.warn("[friends] add", e); toast(e.nice ? e.message : "Couldn't add them. Check your internet and try again."); return false; }
  }
  $("#frAdd").onclick = async () => { const b = $("#frAdd"), i = $("#frSearch"); if (b.disabled) return; b.disabled = true; if (await addFriend(i.value)) { i.value = ""; paintFriends(); } else i.focus(); b.disabled = false; };
  $("#frSearch").onkeydown = e => { if (e.key === "Enter") $("#frAdd").click(); };
  $("#frList").onclick = async e => {
    const b = e.target.closest("[data-fr]"), row = e.target.closest(".fr[data-id]"); if (!b || !row) return;
    const id = row.dataset.id, a = b.dataset.fr, F = NFriends, f = F.friends.concat(F.requests, F.sent).find(x => x.id === id); if (!f) return;
    if (a === "chat") { location.hash = "#messages/" + id; return; }
    if (a === "join") { NActivity.join(f); return; }
    if (a === "more") { const r = b.getBoundingClientRect(); friendMenu(f, r.left, r.bottom + 6); return; }
    b.disabled = true;
    try { if (a === "accept") { await F.accept(f); toast(`You and ${f.name} are now friends`); } else await F.remove(f); if (a === "accept") F.refresh(); }
    catch (err) { console.warn("[friends]", err); b.disabled = false; toast("That didn't work. Check your internet and try again."); }
  };
  $("#frList").oncontextmenu = e => {
    const row = e.target.closest(".fr[data-id]"), f = row && NFriends.friends.find(x => x.id === row.dataset.id); if (!f) return;
    e.preventDefault(); friendMenu(f, e.clientX, e.clientY);
  };
  function askNick(f) { const n = prompt("Nickname for " + f.name + " (leave empty to remove). Only you see it.", f.nick); if (n !== null) NFriends.nick(f.id, n.trim().slice(0, 24)); }
  function friendMenu(f, x, y) {
    closePops();
    const p = document.createElement("div"); p.className = "pop"; p.dataset.temp = "1";
    p.innerHTML = `<button data-a="msg">${ICON.chat}Send Message</button>${NActivity.canInvite() ? `<button data-a="invite">${ICON.open}Invite to Play</button>` : ""}<hr>
      <button data-a="best" class="y"><svg viewBox="0 0 24 24"><path d="m12 4 2.4 5 5.6.6-4.2 3.8 1.2 5.6-5-2.9-5 2.9 1.2-5.6L4 9.6 9.6 9z"/></svg>${f.pinned ? "Remove Best Friend" : "Add Best Friend"}</button>
      <button data-a="nick"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.5 1.6-2 3-2s2.4.5 3 2M14 10h4M14 13h3"/></svg>Set Nickname</button>
      <button data-a="copy">${ICON.copy}Copy Username</button><hr>
      <button data-a="del" class="r"><svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.6-3.6 3-5.5 6.5-5.5M15 17h6"/></svg>Unfriend</button>`;
    document.body.appendChild(p);
    p.style.position = "fixed"; p.style.left = Math.max(8, Math.min(x, innerWidth - 240)) + "px"; p.style.top = Math.min(y, innerHeight - p.offsetHeight - 10) + "px";
    p.onclick = ev => {
      const a = ev.target.closest("[data-a]")?.dataset.a; if (!a) return;
      p.remove();
      if (a === "msg") location.hash = "#messages/" + f.id;
      if (a === "invite") NActivity.invite(f);
      if (a === "best") NFriends.pin(f.id);
      if (a === "nick") askNick(f);
      if (a === "copy") { navigator.clipboard?.writeText(f.name).catch(() => {}); toast("Copied " + f.name); }
      if (a === "del" && confirm(`Unfriend ${f.name}? You won't be able to message each other.`)) NFriends.remove(f).then(() => toast("Removed " + f.name), () => toast("Couldn't remove them. Check your internet and try again."));
    };
  }

  /* ================= MESSAGES =================
     js/relay.js draws the page */
  function paintRelay() { const wait = friendsNote("Messages"); if (wait) NRelay.lock(wait); else NRelay.paint(); }
  $("#rlNew").onclick = () => {
    if (!signedIn()) { authModal("in"); return; }
    if (NFriends.state !== "ready") return;
    const row = (f, btn) => `<div class="fr" data-id="${esc(f.id)}">${f.face !== undefined ? faceImg(f) : ""}<span class="who"><b>${esc(f.name)}</b></span>${btn}</div>`;
    const box = openModal(`<div class="up-pop add-pop"><button class="modal-x" data-close aria-label="Close">${ICON.x}</button><h2>Add a friend</h2>
      <p class="muted">Type their Nexus username. Yours is <b>${esc(NFriends.name)}</b>.</p>
      <form class="fr-find"><label class="search"><input maxlength="16" placeholder="Username" aria-label="Username" spellcheck="false" autocomplete="off"></label><button type="submit" class="btn btn-acc">Add</button></form>
      <div class="add-req"></div></div>`);
    const reqs = () => { $(".add-req", box).innerHTML = NFriends.requests.length ? `<p class="fr-sec">Friend requests</p>` + NFriends.requests.map(f => row(f, `<button type="button" class="btn btn-acc" data-ok>Accept</button><button type="button" class="msg" data-no aria-label="Decline ${esc(f.name)}">${ICON.x}</button>`)).join("") : ""; };
    reqs();
    const input = $("input", box); setTimeout(() => input.focus(), 30);
    $("form", box).onsubmit = async e => { e.preventDefault(); const b = $("[type=submit]", box); b.disabled = true; if (await addFriend(input.value)) closeModal(); b.disabled = false; };
    $(".add-req", box).onclick = async e => {
      const b = e.target.closest("[data-ok],[data-no]"); if (!b) return;
      const f = NFriends.requests.find(x => x.id === b.closest("[data-id]").dataset.id); if (!f) return;
      b.disabled = true;
      try { if ("ok" in b.dataset) { await NFriends.accept(f); toast(`You and ${f.name} are now friends`); } else await NFriends.remove(f); reqs(); }
      catch (err) { console.warn("[friends]", err); b.disabled = false; toast("That didn't work. Check your internet and try again."); }
    };
  };

  /* ================= VERSIONS ================= */
  const SYNC = {full: "Uses your Locker name, skin and cape", noCape: "Uses your Locker name and skin (this version can't show capes)", name: "Uses your Locker name (this version can't take custom skins)", none: "Set your name and skin inside the game for now"};
  /* the dropdown next to the search picks which cards show; the search looks through those (like Feather Launcher's) */
  const VTYPES = {vanilla: {name: "Vanilla", groups: VERSION_GROUPS, one: "version"}, modded: {name: "Modded", groups: CLIENTS, one: "client"}};
  let vtype = "vanilla", vtPick = {}; /* vtPick: what was picked in a card's own list since the last search */
  const vtWords = () => $("#vtSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
  const vtHit = (v, words) => { const t = [v.name, v.client, v.ver].join(" ").toLowerCase(); return words.every(w => t.includes(w)); };
  const vtFind = (type, words) => VTYPES[type].groups.filter(g => g.items.some(v => vtHit(v, words)));
  /* Modded starts with a card for each Minecraft version that has clients. It opens that version's own page (vfam).
     A search from the first page looks through all the clients, and one from a version's page through that version's. */
  const FAMS = []; /* {id: "1.8", name ("26.x", because "26 clients" sounds like a count), img, groups: its cards in CLIENTS} */
  for (const g of CLIENTS) {
    const p = g.items[0].ver.split("."), id = p[0] === "1" ? p[0] + "." + p[1] : p[0];
    let f = FAMS.find(x => x.id === id);
    if (!f) { const van = VERSION_GROUPS.find(x => x.id === id); FAMS.push(f = {id, name: id.includes(".") ? id : id + ".x", img: (van || g).items[0].img, groups: []}); }
    f.groups.push(g);
  }
  let vfam = null, vtShow = null; /* vtShow: the client whose logo was clicked, to bring its card into view */
  const vtHash = (t, f) => { location.hash = "#versions/" + t + (f ? "/" + f : ""); };
  function setType(t, fam) {
    const f = t === "modded" && FAMS.find(x => x.id === fam) || null, swap = t !== vtype || f !== vfam;
    vtype = t; vfam = f; vtPick = {};
    $("#vtTitle").textContent = f ? f.name + " CLIENTS" : "CHANGE VERSION";
    $("#vtBack").hidden = !f;
    const one = f ? f.name + " client" : VTYPES[t].one;
    $("#vtSel").value = t; vtDrop.refresh();
    $("#vtSearch").placeholder = `Search ${one}s…`; $("#vtSearch").setAttribute("aria-label", `Search ${one}s`);
    paintVersions(swap);
    const show = vtShow && cardEls.get("modded:" + vtShow); vtShow = null;
    if (show && show.isConnected) { show.scrollIntoView({block: "nearest"}); $("[data-go]", show).focus({preventScroll: true}); }
    warmCards();
  }
  /* makes the cards that aren't showing yet ahead, which loads their pictures, so they're there when the page switches */
  let warmed = false;
  function warmCards() {
    if (warmed) return;
    warmed = true;
    const go = () => { [...Object.keys(VTYPES).flatMap(t => versionCards(t, VTYPES[t].groups.filter(g => !cardEls.has(t + ":" + g.id)), [])), ...famCards()].forEach(x => $$("img", x).forEach(i => i.decode && i.decode().catch(() => {}))); };
    window.requestIdleCallback ? requestIdleCallback(go, {timeout: 1500}) : setTimeout(go, 400);
  }
  $("#vtSel").innerHTML = Object.entries(VTYPES).map(([id, x]) => `<option value="${id}" data-tag="${x.groups.length}">${x.name}</option>`).join("");
  const vtDrop = NGlide($("#vtSel"), {onPick: t => vtHash(t)}); /* picking Modded again on a version's page goes back to all of them */
  $("#vtSearch").oninput = () => { vtPick = {}; paintVersions(); };

  /* The cards stay on the page and only what changed in one is redrawn, so hovering, searching and picking don't flash.
     swap: another page of cards, so the old cards fade out under the new ones. Otherwise new cards fade in and the rest
     slide to their new place. */
  const cardEls = new Map();
  const calm = matchMedia("(prefers-reduced-motion:reduce)");
  function paintVersions(swap) {
    const grid = $("#vgrid"), before = new Map([...grid.children].map(x => [x, x.getBoundingClientRect()]));
    const words = vtWords(), groups = vtFind(vtype, words).filter(g => !vfam || vfam.groups.includes(g)), anim = !calm.matches && before.size && grid.animate;
    $$(".vt-ghost").forEach(x => x.remove());
    if (!groups.length) {
      const other = Object.keys(VTYPES).sort(t => t === vtype ? -1 : 1).find(t => (vfam || t !== vtype) && vtFind(t, words).length);
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>No ${vfam ? vfam.name + " " : ""}${VTYPES[vtype].one}s match that search</b>${other ? `<button type="button" class="btn" data-vt="${other}">Look in ${other === vtype ? "all clients" : VTYPES[other].name}</button>` : "<span>Try a different name or number.</span>"}</div>`;
      return;
    }
    const cards = vtype === "modded" && !vfam && !words.length ? famCards() : versionCards(vtype, groups, words);
    swap = swap || !cards.some(x => before.has(x));
    if (swap && anim) {
      const ghost = document.createElement("div");
      ghost.className = "vgrid vt-ghost"; ghost.setAttribute("aria-hidden", "true");
      ghost.append(...grid.children); grid.before(ghost);
      ghost.animate({opacity: [1, 0]}, {duration: 200, easing: "ease-out", fill: "forwards"}).onfinish = () => ghost.remove();
    }
    for (const x of [...grid.children]) if (!cards.includes(x)) x.remove();
    cards.forEach((x, i) => { if (grid.children[i] !== x) grid.insertBefore(x, grid.children[i] || null); });
    if (!anim) return;
    for (const x of cards) if (x._move) { x._move.cancel(); x._move = null; }
    const now = cards.map(x => x.getBoundingClientRect()); /* all read before any starts moving */
    cards.forEach((x, i) => {
      const old = !swap && before.get(x), dx = old ? old.left - now[i].left : 0, dy = old ? old.top - now[i].top : 0;
      if (!old) x._move = x.animate({opacity: [0, 1], translate: ["0 8px", "0 0"]}, {duration: 260, delay: swap ? (i / 3 | 0) * 25 : 0, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards"});
      else if (Math.abs(dx) + Math.abs(dy) > 3) x._move = x.animate({translate: [`${dx}px ${dy}px`, "0 0"]}, {duration: 240, easing: "cubic-bezier(.2,.75,.25,1)"});
    });
  }
  /* what a card starts on: the version last picked in its list, and that version's build */
  const usualOf = g => g.items.find(v => v.id === load("nexus.grp", {})[g.id]) || g.items.find(v => v.id === S.sel.id) || g.items[0];
  const usualBuild = v => buildOf(v, (v.id === S.sel.id ? S.sel.build : "") || S.vset(v.id).build || "WASM");
  function famCards() {
    return FAMS.map(f => {
      const key = "fam:" + f.id, n = f.groups.length;
      let el = cardEls.get(key);
      if (!el) {
        el = document.createElement("div"); el.dataset.fam = f.id; cardEls.set(key, el);
        el.innerHTML = `<div class="vc-art"><img src="${esc(f.img)}" alt="" draggable="false"></div><div class="vc-big">${esc(f.name)}</div>
          <b class="vc-name">${n} client${n === 1 ? "" : "s"}</b>
          <div class="vc-bot"><span class="vc-logos">${f.groups.slice(0, 6).map(g => `<button type="button" data-client="${esc(g.id)}" aria-label="Open ${esc(f.name)} with ${esc(g.label)} picked"><img src="${esc(g.items[0].img)}" alt="" draggable="false"><span>${esc(g.label)}</span></button>`).join("")}</span>
          <span class="fill"></span><button type="button" class="vc-go vc-open" aria-label="Open the ${esc(f.name)} clients">OPEN</button></div>`;
      }
      el.className = "vc vc-fam";
      return el;
    });
  }
  function versionCards(type, groups, words) {
    const s = S.sel;
    return groups.map(g => {
      const usual = usualOf(g);
      /* a search for one version of a card shows that version */
      const cur = vtPick[g.id] || vtHit(usual, words) ? usual : g.items.find(v => vtHit(v, words));
      const b = usualBuild(cur);
      const sel = cur.id === s.id;
      const big = g.id === "26" ? cur.id : g.label;
      const key = type + ":" + g.id;
      let el = cardEls.get(key);
      if (!el) { el = document.createElement("div"); el.innerHTML = `<div class="vc-art"><img alt="" draggable="false"></div><div class="vc-in"></div>`; el.dataset.g = g.id; cardEls.set(key, el); }
      el.className = "vc" + (sel ? " sel" : "") + (cur.client ? " vc-client" : "");
      el.dataset.id = cur.id; el.dataset.b = b.label;
      NRate.draw(el, cur);
      if (el._img !== cur.img) { el._img = cur.img; $(".vc-art img", el).src = cur.img; }
      const inner = `${cur.client ? `<b class="vc-name">${esc(cur.client)}</b>` : `<div class="vc-big">${esc(big)}</div>`}
        ${cur.tag ? `<span class="vc-tag">${esc(cur.tag)}</span>` : ""}
        <div class="vc-dd"><select aria-label="${esc(g.label)} version" ${g.items.length > 1 ? "" : "disabled"}>${g.items.map(v => `<option value="${esc(v.id)}" ${v.id === cur.id ? "selected" : ""}>${esc(v.ver)}</option>`).join("")}</select></div>
        <span class="vc-sync">${esc([SYNC[cur.noCape ? "noCape" : cur.syncs], cur.note].filter(Boolean).join(" · "))}</span>
        <div class="vc-bot">
          ${cur.builds.length > 1 ? `<button type="button" class="vc-ld" data-flip title="Switch between WASM (faster) and JS (works in more browsers)">${esc(b.label)}</button>` : `<span class="vc-ld" title="${b.label === "JS" ? "JavaScript build" : "WebAssembly build"}">${esc(b.label || "WASM")}</span>`}
          <span class="fill"></span>
          <button type="button" class="vc-gear" data-gear title="Version settings">${ICON.gear}</button>
          <button type="button" class="vc-go" data-go>Launch</button>
        </div>`;
      if (el._inner !== inner) { el._inner = inner; $(".vc-in", el).innerHTML = inner; NGlide($(".vc-dd select", el)); }
      return el;
    });
  }
  $("#vgrid").onclick = e => {
    const vt = e.target.closest("[data-vt]"); if (vt) { vtHash(vt.dataset.vt); return; }
    const card = e.target.closest(".vc"); if (!card) return;
    /* a logo on a version's card opens the version's page with that client picked, ready to launch or to pick another build */
    const logo = e.target.closest("[data-client]");
    if (logo) { const v = usualOf(CLIENTS.find(g => g.id === logo.dataset.client)); S.sel = {id: v.id, build: usualBuild(v).label}; paintLaunch(); vtShow = logo.dataset.client; vtHash("modded", card.dataset.fam); return; }
    if (card.dataset.fam) { vtHash("modded", card.dataset.fam); vtDrop.button.focus({preventScroll: true}); return; }
    const id = card.dataset.id, b = card.dataset.b;
    if (e.target.closest(".vc-dd")) return;
    if (e.target.closest("[data-flip]")) { const v = findVersion(id), nb = v.builds.find(x => x.label !== b) || v.builds[0]; S.setVset(id, {build: nb.label}); S.sel = {id, build: nb.label}; paintVersions(); paintLaunch(); return; }
    if (e.target.closest("[data-gear]")) { versionSettings(id); return; }
    S.sel = {id, build: b}; paintLaunch();
    if (e.target.closest("[data-go]")) { NGame.launch(id, b); return; }
    paintVersions();
  };

  /* a version picked in a card's own list. The card is redrawn, so its new button gets the focus */
  $("#vgrid").onchange = e => {
    const card = e.target.closest(".vc"), id = e.target.value, g = card.dataset.g, m = load("nexus.grp", {});
    vtPick[g] = true; m[g] = id; save("nexus.grp", m);
    S.sel = {id, build: S.vset(id).build || "WASM"}; paintVersions(); paintLaunch();
    $(".gs-b", card).focus({preventScroll: true});
  };

  /* ---------- version settings popup (Loader / Mods / Shaders / Worlds / Resources / Advanced) ---------- */
  const MTABS = [
    ["loader", "Loader", '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/></svg>'],
    "-",
    ["mods", "Mods", '<svg viewBox="0 0 24 24"><path d="M9.5 6.5a2.5 2.5 0 0 1 5 0V8H18a1 1 0 0 1 1 1v3h-1.5a2.3 2.3 0 0 0 0 4.6H19V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h3.5z"/></svg>'],
    ["packs", "Data Packs", '<svg viewBox="0 0 24 24"><path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5"/></svg>'],
    ["shaders", "Shaders", '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>'],
    ["worlds", "Worlds", '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/></svg>'],
    ["resources", "Resources", '<svg viewBox="0 0 24 24"><path d="M12 3.5 20 8v8l-8 4.5L4 16V8z"/><path d="M4 8l8 4.5L20 8M12 12.5v8"/></svg>'],
    "-"
  ];
  function versionSettings(id, tab) {
    let v = findVersion(id); tab = tab || "loader";
    const box = openModal(`<div class="modal"><button class="modal-x" data-close>${ICON.x}</button>
      <nav class="mnav"><div class="mnav-ver"><small>VERSION</small><select id="msVer" aria-label="Version">${ALL_VERSIONS.map(x => `<option value="${esc(x.id)}" ${x.id === id ? "selected" : ""}>${esc(x.short)}</option>`).join("")}</select></div>
        ${MTABS.map(t => t === "-" ? "<hr>" : `<button type="button" data-t="${t[0]}">${t[2]}${t[1]}</button>`).join("")}
        <span class="fill"></span><button type="button" class="adv" data-t="advanced">${ICON.gear}Advanced</button></nav>
      <div class="mbody" id="msBody"></div></div>`, true);
    const body = $("#msBody", box);
    const show = t => {
      /* a client has its mods inside it, except Chromium Live Mods (js/javamods.js). Every other version gets Lua mods (js/luamods.js) and data packs (js/mods.js) */
      $(".mnav [data-t=packs]", box).hidden = !!v.client;
      if (v.client && t === "packs") t = "mods";
      tab = t; $$(".mnav [data-t]", box).forEach(b => b.classList.toggle("on", b.dataset.t === t));
      const vs = S.vset(v.id), b = buildOf(v, vs.build || S.sel.build);
      const bar = (ph, extra) => `<div class="mbar"><label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="${ph}" id="msQ"></label><span class="fill"></span>${extra || ""}<button class="sq" title="Filter">${ICON.filter}</button></div>`;
      const skel = n => Array.from({length: n}, () => `<div class="skel"><i style="width:52px;height:52px;border-radius:10px"></i><span style="flex:1"><i style="width:160px;height:14px;margin-bottom:8px"></i><i style="width:100px;height:8px"></i></span><i style="width:150px;height:12px"></i><i style="width:20px;height:20px"></i></div>`).join("");
      const head = (ico, title, sub) => `<div class="mrow"><span class="ico">${ico}</span><span class="t"><b>${title}</b><small>${sub}</small></span><span class="r">Saved in this browser ${ICON.cloud.replace("<svg", '<svg style="width:16px;height:16px;vertical-align:-3px"')}</span></div>`;
      if (t === "loader") {
        body.innerHTML = bar("Find a build…") + `<p class="mhint">${v.builds.length} build${v.builds.length > 1 ? "s" : ""} available</p><div class="mlist">` +
          v.builds.map(x => `<label class="mrow" style="cursor:pointer"><span class="ico">${x.label === "JS" ? "JS" : "WA"}</span><span class="t"><b>${esc(v.name)}${x.label ? " · " + esc(x.label) : ""}</b><small>${x.label === "JS" ? "JavaScript: works in more browsers, a bit slower" : "WebAssembly: fastest, needs a recent Chrome, Edge or Firefox"}</small></span><span class="r">${mb(x.size)}</span><span class="radio"><input type="radio" name="msB" value="${esc(x.label)}" ${x === b ? "checked" : ""}></span></label>`).join("") + `</div>`;
        $$("input[name=msB]", body).forEach(r => r.onchange = () => { S.setVset(v.id, {build: r.value}); if (S.sel.id === v.id) S.sel = {id: v.id, build: r.value}; paintLaunch(); toast("Build saved"); });
      } else if (t === "packs") {
        NMods.tab(v, body);
      } else if (t === "mods" && !v.client) {
        NLua.tab(v, body);
      } else if (t === "mods" && v.live) {
        NJava.tab(v, body);
      } else if (t === "mods" || t === "shaders" || t === "resources") {
        const word = {mods: "mod", shaders: "shader pack", resources: "resource pack"}[t];
        body.innerHTML = bar(`Find a ${word}…`, t === "mods" ? `<button class="sq" title="Up to date" style="color:var(--l-green,#4fbf62)">${'<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.35-5.65M20 4v5h-5"/></svg>'}</button>` : "") + `<p class="mhint">${v.client && t !== "resources" ? "Built into the client" : `0 ${word}s loaded`}</p><div class="mlist">` +
          head(ICON.plus, t === "mods" ? "3rd Party Mods" : t === "shaders" ? "Shader Packs" : "Resource Packs",
            t === "resources" ? "Add resource packs inside the game: Options > Resource Packs." : v.client ? "This client's " + word + "s are inside the game. Look for its own menu there." : "Vanilla Eaglercraft can't load " + word + "s. The modded clients on the Versions page can.") +
          `<div class="mempty"><b>Nothing here yet</b>${t === "resources" ? "Packs you add in the game stay with this version." : "Nexus can't add " + word + "s to " + esc(v.short) + " from here."}</div></div>`;
      } else if (t === "worlds") {
        body.innerHTML = bar("Find a world…") + `<p class="mhint">Fetching worlds…</p><div class="mlist">` + head(ICON.plus, "Worlds", "Drag &amp; drop files here, or browse to add worlds.") + skel(4) + `</div>`;
        setTimeout(() => { if (tab !== "worlds" || !body.isConnected) return; $(".mhint", body).textContent = "Worlds live inside the game";
          $$(".skel", body).forEach(s => s.remove());
          $(".mlist", body).insertAdjacentHTML("beforeend", `<div class="mempty"><b>Your ${esc(v.short)} worlds are saved in this browser</b>Open the game and use Singleplayer to play, back up (Export) or bring in (Import) a world.</div>`); }, 900);
      } else {
        const st = S.settings;
        body.innerHTML = bar("Search settings…") + `<p class="mhint">&nbsp;</p><div class="mlist">
          <div class="mrow"><span class="ico">${ICON.gear}</span><span class="t"><b>Advanced Settings</b><small class="warn">ⓘ Proceed with caution. Wrong values here can stop this version from starting.</small></span><span class="r">Saved in this browser</span></div>
          <div class="mrow" style="align-items:flex-start"><span class="ico">${ICON.open}</span><span class="t"><b>Open in a new tab</b><small>Run ${esc(v.short)} in its own browser tab instead of inside Nexus.</small></span><label class="ck">Enabled <input type="checkbox" id="msTab" ${(vs.newTab == null ? st.newTab : vs.newTab) ? "checked" : ""}></label></div>
          <div class="mrow" style="align-items:flex-start"><span class="ico"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.01M8 17h.01"/></svg></span><span class="t"><b>Join a server on launch</b><small>Connect to this server as soon as the game starts (wss:// address).</small>
            <span class="opts"><input type="text" id="msJoin" placeholder="wss://play.example.net" value="${esc(vs.join)}" spellcheck="false"><button class="btn" id="msJoinSave">Save</button></span></span><label class="ck">Enabled <input type="checkbox" id="msJoinOn" ${vs.join ? "checked" : ""}></label></div>
          <div class="mrow" style="align-items:flex-start"><span class="ico">${ICON.trash}</span><span class="t"><b>Reset this version's settings</b><small>Puts the build, new-tab and join options for ${esc(v.short)} back to normal. Worlds are not touched.</small></span><button class="btn btn-red" id="msReset">Reset</button></div></div>`;
        $("#msTab", body).onchange = e => { S.setVset(v.id, {newTab: e.target.checked}); toast("Saved"); };
        const saveJoin = () => { const val = $("#msJoin", body).value.trim(); if (val && !/^wss?:\/\//i.test(val)) { toast("Server addresses start with wss://"); return; } S.setVset(v.id, {join: val}); $("#msJoinOn", body).checked = !!val; toast(val ? "Will join " + val : "Join turned off"); };
        $("#msJoinSave", body).onclick = saveJoin;
        $("#msJoinOn", body).onchange = e => { if (!e.target.checked) { $("#msJoin", body).value = ""; } saveJoin(); };
        $("#msReset", body).onclick = () => { const all = load("nexus.vset", {}); delete all[v.id]; save("nexus.vset", all); show("advanced"); toast("Settings reset"); };
      }
      const q = $("#msQ", body); if (q) q.oninput = () => { const s = q.value.toLowerCase(); $$(".mrow", body).forEach((r, i) => { if (i || t === "loader") r.style.display = !s || r.textContent.toLowerCase().includes(s) ? "" : "none"; }); };
    };
    $$(".mnav [data-t]", box).forEach(b => b.onclick = () => show(b.dataset.t));
    NGlide($("#msVer", box));
    $("#msVer", box).onchange = e => { v = findVersion(e.target.value); show(tab); };
    show(tab);
  }

  /* ================= APP SETTINGS ================= */
  const SI = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const STABS = [["game", "Game", SI('<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17 13.5h.01"/>')], ["account", "Account", SI('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>')],
    ["look", "Appearance", SI('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>')], ["privacy", "Privacy", SI('<path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6z"/>')], ["storage", "Storage", SI('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/>')],
    ["import", "Import", SI('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>')], ["notifications", "Notifications", SI('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/>')], ["report", "Report a problem", SI('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5M12 16h.01"/>')], ["about", "About", SI('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>')]];
  async function appSettings(tab) {
    tab = tab || "game";
    const box = openModal(`<div class="modal"><button class="modal-x" data-close>${ICON.x}</button>
      <nav class="mnav"><label class="search msearch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="Search settings…" id="asQ"></label>
      ${STABS.map(t => `<button type="button" data-t="${t[0]}">${t[2]}${t[1]}</button>`).join("")}</nav>
      <div class="mbody" id="asBody" style="overflow:auto"></div></div>`, true);
    const body = $("#asBody", box);
    const row = (ico, t, s, right, extra) => `<div class="mrow" style="align-items:flex-start"><span class="ico">${ico}</span><span class="t"><b>${t}</b><small>${s}</small>${extra || ""}</span>${right || ""}</div>`;
    const show = async t => {
      if (t === "report") { NFeedback.open(); return; }
      $$(".mnav [data-t]", box).forEach(b => b.classList.toggle("on", b.dataset.t === t));
      const st = S.settings;
      const H = (a, b, c) => `<div class="stor-h"><h2><b>${a}</b>${b}</h2><small>${c || ""}</small></div>`;
      if (t === "game") {
        body.innerHTML = H("Game", "", "") + `<div class="mlist" style="flex:none">` +
          row(ICON.open, "How games open", "On this page, in a window with only the game in it, or in a new tab. Each version can pick a new tab in its own settings." + (WCO.matches || matchMedia("(display-mode: standalone)").matches ? "" : " Browsers keep a thin address bar on the game's window. Install Nexus as an app and it's gone."),
            `<span class="seg" role="group" aria-label="How games open">${[["page", "In Nexus", '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14"/>'], ["win", "Own window", '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9h17"/>'], ["tab", "New tab", '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>']]
              .map(([k, name, ico]) => `<button type="button" data-open="${k}" aria-pressed="${(st.newTab ? "tab" : st.win ? "win" : "page") === k}">${SI(ico)}${name}</button>`).join("")}</span>`) +
          row('<svg viewBox="0 0 24 24"><path d="M5 9v6h4l5 4V5L9 9zM17 9a4 4 0 0 1 0 6"/></svg>', "Sounds", "Play a short sound when a download finishes.", `<label class="ck">Enabled <input type="checkbox" data-k="sound" ${st.sound ? "checked" : ""}></label>`) +
          row('<svg viewBox="0 0 24 24"><path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5"/></svg>', "Home version", `Launch on the Home page starts <b>${esc(findVersion(S.sel.id).name)}</b>.`, `<a class="btn" href="#versions" data-close>Change</a>`) + `</div>`;
        $$("[data-open]", body).forEach(b => b.onclick = () => {
          S.settings = Object.assign(S.settings, {newTab: b.dataset.open === "tab", win: b.dataset.open === "win"});
          $$("[data-open]", body).forEach(x => x.setAttribute("aria-pressed", x === b));
        });
      } else if (t === "look") {
        const mode = (k, name, ico) => `<button type="button" data-theme="${k}" aria-pressed="${st.theme === k}">${SI(ico)}${name}</button>`;
        const nav = (on, name, ico) => `<button type="button" data-float="${on}" aria-pressed="${!!st.floatNav === on}">${SI(ico)}${name}</button>`;
        body.innerHTML = H("Appearance", "", "") + `<div class="mlist" style="flex:none">` +
          row(SI('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>'), "Light or dark", "How Nexus looks. Games keep their own look. This browser remembers what you pick.",
            `<span class="seg" role="group" aria-label="Light or dark">${mode("light", "Light", '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>')}${mode("dark", "Dark", '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>')}</span>`) +
          row(SI('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M9 5v14"/>'), "Sidebar", "Keep the sidebar, or hide it so only its buttons float over the page.",
            `<span class="seg" role="group" aria-label="Sidebar">${nav(false, "Sidebar", '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M9 5v14"/>')}${nav(true, "Floating buttons", '<rect x="9.5" y="3" width="5" height="5" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.5"/><rect x="9.5" y="16" width="5" height="5" rx="1.5"/>')}</span>`) + `</div>`;
        $$("[data-float]", body).forEach(b => b.onclick = () => {
          S.settings = Object.assign(S.settings, {floatNav: b.dataset.float === "true"}); paintNav();
          $$("[data-float]", body).forEach(x => x.setAttribute("aria-pressed", x === b));
        });
        $$("[data-theme]", body).forEach(b => b.onclick = () => {
          S.settings = Object.assign(S.settings, {theme: b.dataset.theme}); paintTheme();
          $$("[data-theme]", body).forEach(x => x.setAttribute("aria-pressed", x === b));
        });
      } else if (t === "account") {
        const a = ACC(), u = a && a.user;
        const pic = u && u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer" style="width:52px;height:52px;border-radius:10px">` : `<span class="ico">${SI('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>')}</span>`;
        const acctRow = u
          ? `<div class="mrow">${pic}<span class="t"><b>${esc(u.email || u.name || "Signed in")}</b><small>Signed in with ${esc(u.via)}. Your username and skin are saved to this account and follow you to every device.</small></span><button class="btn" id="asOut">Sign out</button></div>`
          : row(SI('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>'), "Nexus account", a && a.error ? "Accounts couldn't load. If you use an ad blocker, turn it off for this site and reload." : "Sign up to keep your username and skin on every device. Feather Launcher accounts work too.",
              `<span style="display:flex;gap:8px;flex:none"><button class="btn btn-acc" id="asUp">Sign up</button><button class="btn" id="asIn">Sign in</button></span>`);
        body.innerHTML = H("Account", "", u ? "SIGNED IN" : "NOT SIGNED IN") + `<div class="mlist" style="flex:none">` + acctRow +
          row('<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/></svg>', "Username", `You play as <b>${esc(S.name || "Player")}</b> in every version.`, `<button class="btn" id="asRen">Change</button>`) +
          row('<svg viewBox="0 0 24 24"><path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z"/></svg>', "Skin", "Pick or upload your skin in the Locker. It's put into each version before it starts.", `<a class="btn" href="#locker" data-close>Open Locker</a>`) + `</div>` +
          (u ? `<form class="mlist about" id="asAbout"><h3>Your profile</h3><p class="muted">Friends you've added see this next to your chat. Both are optional. Don't share personal info like your full name, school or address.</p>
            <label for="asPro">Pronouns</label><input type="text" id="asPro" maxlength="${NFriends.PRONOUNS}" placeholder="Add your pronouns" autocomplete="off" value="${esc(NFriends.pronouns)}">
            <label for="asBio">Bio</label><textarea id="asBio" rows="4" maxlength="${NFriends.BIO}" placeholder="Tell your friends about yourself">${esc(NFriends.bio)}</textarea>
            <div><small class="muted" id="asBioN"></small><button type="submit" class="btn btn-acc">Save profile</button></div></form>` : "");
        if (u) {
          const f = $("#asAbout", body), bio = $("#asBio", f), pro = $("#asPro", f), b = $("[type=submit]", f), count = () => { $("#asBioN", f).textContent = `${bio.value.length} / ${NFriends.BIO}`; };
          /* opened before the profile arrived: fill it in once it does, unless they've started typing */
          let typed = false;
          const fill = () => { if (!f.isConnected) { removeEventListener("nexus:friends", fill); return; } b.disabled = NFriends.state !== "ready"; if (!typed) { bio.value = NFriends.bio; pro.value = NFriends.pronouns; count(); } };
          addEventListener("nexus:friends", fill); fill();
          f.oninput = () => { typed = true; count(); };
          f.onsubmit = async e => {
            e.preventDefault(); b.disabled = true;
            try { const changed = await NFriends.saveAbout(bio.value, pro.value); typed = false; fill(); toast(changed ? "Profile saved. Links, contact info or bad words may have been hidden." : "Profile saved"); }
            catch (err) { if (!err.nice) console.warn("[profile]", err); toast(err.nice ? err.message : "Couldn't save your profile. Check your internet and try again."); }
            b.disabled = NFriends.state !== "ready";
          };
        }
        $("#asRen", body).onclick = () => { closeModal(); renameDialog(); };
        const form = mode => authModal(mode, () => appSettings("account"));
        if ($("#asUp", body)) $("#asUp", body).onclick = () => form("up");
        if ($("#asIn", body)) $("#asIn", body).onclick = () => form("in");
        if ($("#asOut", body)) $("#asOut", body).onclick = async () => { if (confirm("Sign out? Your username and skin stay saved in your account, and this browser goes back to a blank profile.")) { await a.signOut(); } };
      } else if (t === "privacy") {
        body.innerHTML = H("Privacy", "", "") + `<div class="mlist" style="flex:none">` +
          row('<svg viewBox="0 0 24 24"><path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6z"/></svg>', "Where your data lives", "Without an account, everything stays in this browser. With one, your username and skin are also saved to your account (Firebase, shared with Feather Launcher). Your email is saved there too; only you and the launcher's owner can see it, never other players. Your username, your skin's face, your bio and pronouns, your friends list and your chats are saved there as well. Friends you both added can see when you're online and what you're playing: the version, the server's address, or your world's name, and the join code while it's open to LAN. You can turn that off below. Only friends you've added can see your profile, and only the two of you can see your messages, and if someone reports a chat, the launcher's owner can read it. Screenshots, nicknames and other settings stay in this browser. The server list is loaded from Feather Launcher's site, and opening a server's page asks that server for its status, and so does Home for the server you played on last. The picture of that server's lobby on Home is made on this device and stays here. Google Analytics counts visits and which Nexus pages are opened; your username, skin and friends are never sent to it. Nexus also counts how many times each version is launched, without saving who launched it. A problem report sends what you write, your browser and device, and the game's error message to the launcher's owner, without your name or account.", "") +
          row('<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17 13.5h.01"/></svg>', "What friends see", "Only people who are friends with you both ways. While your world is open to LAN, they can join it, unless you set it to Hidden in the game. Players who join a world can find out its owner's IP address.", "",
            `<span class="opts"><select id="asSee" aria-label="What friends see">${[["game", "What I'm playing and where"], ["online", "Only that I'm online"], ["off", "Nothing, I look offline"]].map(([k, t]) => `<option value="${k}" ${NActivity.mode() === k ? "selected" : ""}>${t}</option>`).join("")}</select></span>`) + `</div>`;
        NGlide($("#asSee", body));
        $("#asSee", body).onchange = e => { NActivity.setMode(e.target.value); toast("Saved"); };
      } else if (t === "storage") {
        body.innerHTML = H("Nexus", " Storage", "THIS BROWSER") + `<div class="stor"><p class="muted">Measuring…</p></div>`;
        const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => ({})) : {};
        const gal = await NGallery.bytes().catch(() => 0);
        let lsLocker = 0, lsOther = 0;
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), n = (k.length + (localStorage.getItem(k) || "").length) * 2; if (/^eag\.skin|^nexus\.skins/.test(k)) lsLocker += n; else lsOther += n; }
        const used = est.usage || (gal + lsLocker + lsOther), quota = est.quota || used * 4 || 1;
        const games = Math.max(0, used - gal - lsLocker - lsOther);
        const parts = [["Games &amp; worlds", games, "#9d4fe0"], ["Gallery", gal, "#e8834a"], ["Locker", lsLocker, "#f0d060"], ["Settings", lsOther, "#4fbf62"]];
        const pct = n => Math.max(n ? .4 : 0, n / quota * 100);
        body.innerHTML = H("Nexus", " Storage", "THIS BROWSER") + `<div class="stor"><div style="display:flex;align-items:center;gap:16px"><b style="font-size:19px">Storage</b><span class="fill"></span><span class="muted sm">${mb(used)} / ${(quota / 1073741824).toFixed(1)} GB used</span></div>
          <div class="stor-bar" style="margin-top:12px">${parts.map(p => `<i style="width:${pct(p[1])}%;background:${p[2]}"></i>`).join("")}</div>
          <div class="stor-leg">${parts.map(p => `<span><em style="background:${p[2]}"></em>${p[0]} (${mb(p[1])})</span>`).join("")}<span><em style="background:var(--l-edge,#2b2630)"></em>Free (${((quota - used) / 1073741824).toFixed(1)} GB)</span></div></div>
          <div class="mlist" style="flex:none;margin-top:18px">` +
          row(ICON.trash, "Clear the gallery", "Deletes every screenshot you added to the Gallery.", `<button id="asGal"></button>`) +
          row(ICON.folder, "Saved game files", "Versions you've played are kept here so they start without downloading again. Clearing them doesn't touch your worlds or settings.", `<button id="asGames"></button>`) + `</div>`;
        const hold = (id, what, ask, clear, cleared) => NHold($(id, body), {label: "Hold to clear", done: "Cleared", name: "Hold to clear " + what, ask,
          onHold: async () => { await clear(); toast(cleared); },
          onError: () => toast(`Couldn't clear ${what}. Try again.`),
          onDone: async () => { const had = document.activeElement === $(id, body); await show("storage"); if (had) $(id, body)?.focus(); }});
        hold("#asGal", "the gallery", "Delete every screenshot in the Gallery?", () => NGallery.clear(), "Gallery cleared");
        hold("#asGames", "the saved game files", "Clear the saved game files? Your worlds and settings stay.", () => NGames.clear(), "Saved game files cleared");
      } else if (t === "import") {
        body.innerHTML = H("Import", "", "FROM FEATHERLAUNCHER.PAGES.DEV") + `<div class="mlist" style="flex:none;padding:20px 22px;display:flex;flex-direction:column;gap:14px">
          <p style="margin:0">Bring your stuff over from <b>featherlauncher.pages.dev</b>. A small window from that site opens for a moment, then you pick what to import.</p>
          ${window.NImport ? NImport.WHAT_HTML : ""}
          <div><button class="btn btn-acc" id="asImp">Import from featherlauncher.pages.dev</button></div></div>`;
        $("#asImp", body).onclick = () => window.NImport && NImport.start();
      } else if (t === "notifications") {
        body.innerHTML = H("Notifications", "", "") + `<div class="mlist" style="flex:none">` +
          row('<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/></svg>', "Launcher notifications", "Show news and crash reports under the bell.", `<label class="ck">Enabled <input type="checkbox" data-k="notify" ${st.notify ? "checked" : ""}></label>`) +
          row(ICON.trash, "Clear notifications", "Empties the list under the bell.", `<button class="btn" id="asNt">Clear</button>`) + `</div>`;
        $("#asNt", body).onclick = () => { save("nexus.notifs", []); paintBell(); toast("Cleared"); };
      } else {
        body.innerHTML = H("Eaglercraft", " Nexus", "BUILD 1.0.0") + `<div class="mlist" style="flex:none;padding:20px;line-height:1.6;color:var(--l-ink,#cfcad4)">
          Eaglercraft Nexus plays Eaglercraft right in your browser. The game files are Feather Launcher's copies.
          <br><br>Fan-made. Not affiliated with Mojang or Microsoft. 3D skin viewer: skinview3d (MIT).
          <br><br><a class="btn" href="https://github.com/eaglercraftlaunchers/eaglercraftnexus" target="_blank" rel="noopener">View code on GitHub</a></div>`;
      }
      $$("input[data-k]", body).forEach(c => c.onchange = () => { const s = S.settings; s[c.dataset.k] = c.checked; S.settings = s; toast("Saved"); });
    };
    $$(".mnav [data-t]", box).forEach(b => b.onclick = () => show(b.dataset.t));
    $("#asQ", box).oninput = e => { const q = e.target.value.toLowerCase(); $$(".mnav [data-t]", box).forEach(b => b.style.display = !q || b.textContent.toLowerCase().includes(q) ? "" : "none"); };
    show(tab);
  }
  $("#setBtn").onclick = () => appSettings();

  /* ================= NOTIFICATIONS ================= */
  $("#bellBtn").onclick = () => {
    if ($(".notif")) { closePops(); return; }
    const list = load("nexus.notifs", []);
    const p = document.createElement("div"); p.className = "notif";
    p.innerHTML = `<h3>Notifications</h3>` + (list.length ? list.map(n => `<div class="nt ${n.read ? "read" : ""}"><i></i><span><b>${esc(n.t)}</b><small>${esc(n.s)} · ${esc(ago(n.at))}</small></span></div>`).join("") : `<p class="muted" style="margin:10px">You're all caught up.</p>`);
    document.body.appendChild(p);
    const r = $("#bellBtn").getBoundingClientRect(); if (innerWidth > 980) p.style.top = Math.min(r.top, innerHeight - 340) + "px";
    save("nexus.notifs", list.map(n => Object.assign(n, {read: true}))); paintBell();
  };

  /* ================= SERVERS ================= */
  async function paintServers() {
    const list = await getServers(), q = ($("#svSearch").value || "").toLowerCase();
    $("#svNote").textContent = list.updated ? "Updated " + ago(Date.parse(list.updated)) : "";
    /* the rank is the place in the whole list, so a search doesn't renumber the servers */
    const rank = new Map(list.map((s, i) => [s, i + 1]));
    const f = list.filter(s => !q || (s.name + " " + (s.tags || []).join(" ")).toLowerCase().includes(q));
    $("#svgrid").innerHTML = f.length ? f.map(s => `<div class="sv"><img src="${esc(s.icon || "")}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">
      <span class="t"><b><a class="sv-a" href="${serverHref(s)}"><span class="rk">#${rank.get(s)}</span> ${esc(s.name)}</a></b><small><span class="pl">● ${esc(s.players || 0)} playing</span> · ${esc((s.tags || []).slice(0, 3).join(", "))}</small><p>${esc(s.desc || "")}</p>
      <span class="row"><button class="btn btn-green" data-join="${esc(s.address)}" data-n="${esc(s.name)}">Join</button><button class="btn" data-copy="${esc(s.address)}">${ICON.copy}Copy</button></span></span></div>`).join("")
      : `<div class="empty" style="grid-column:1/-1"><b>No servers found</b><span>${navigator.onLine ? "Try a different search." : "Connect to the internet to see the server list."}</span></div>`;
  }
  $("#svSearch").oninput = paintServers;
  $("#svgrid").onclick = e => { const j = e.target.closest("[data-join]"); if (j) joinServer(j.dataset.join, j.dataset.n); const c = e.target.closest("[data-copy]"); if (c) { navigator.clipboard?.writeText(c.dataset.copy).catch(() => {}); toast("Address copied"); } };

  /* ---------- a server's own page (#servers/<address without wss://>) ---------- */
  const serverKey = s => s.address.replace(/^wss:\/\//i, "").replace(/\/+$/, "");
  const serverHref = s => "#servers/" + esc(encodeURIComponent(serverKey(s)));
  const webUrl = u => /^https:\/\//i.test(u || "") ? u : "";
  let svOpen = "", svScroll = 0;
  async function showServer(sub) {
    let key = ""; try { key = decodeURIComponent(sub || ""); } catch (e) {}
    const view = $('.view[data-view="servers"]'), page = $("#svPage"), was = svOpen;
    if (key && !was) svScroll = view.scrollTop;
    svOpen = key;
    $("#svList").hidden = !!key; page.hidden = !key;
    if (!key) { page.innerHTML = ""; await paintServers(); if (was && !svOpen) view.scrollTop = svScroll; return; }
    view.scrollTop = 0;
    if (key !== was) page.innerHTML = "";
    const list = await getServers();
    if (svOpen !== key) return;
    const i = list.findIndex(s => serverKey(s) === key), s = list[i];
    const back = `<a class="sp-top" href="#servers"><span class="sq"><svg viewBox="0 0 24 24"><path d="m14.5 6-6 6 6 6"/></svg></span>All servers</a>`;
    if (!s) {
      page.innerHTML = `${back}<div class="empty"><b>Server not found</b><span>${navigator.onLine ? "It may be offline right now, or no longer on the list." : "Connect to the internet to see the server list."}</span></div>`;
      return;
    }
    const tags = s.tags || [], banner = webUrl(s.banner), listing = webUrl(s.url);
    const like = list.filter(x => x !== s).map(x => [x, (x.tags || []).filter(t => tags.includes(t)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
    const stat = (id, name, val) => `<div><dt>${name}</dt><dd id="${id}">${val}</dd></div>`;
    page.innerHTML = `${back}
      ${banner ? `<img class="sp-ban" src="${esc(banner)}" alt="" referrerpolicy="no-referrer">` : ""}
      <header class="sp-head"><span class="ic">${serverIcon(s)}</span>
        <div class="sp-t"><h1>${esc(s.name)}</h1><p><span class="rk">#${i + 1}</span> of ${list.length} online servers</p></div>
        <div class="sp-acts"><button class="btn btn-green" id="spJoin">Join server</button><button class="btn" id="spCopy" title="Copy address">${ICON.copy}<span>${esc(s.address)}</span></button></div></header>
      <div class="sp-cols"><div class="sp-main">
        <section><h2>About</h2><p class="sp-desc">${esc(s.desc || "This server hasn't written a description.")}</p>
          ${tags.length ? `<div class="sp-tags">${tags.map(t => `<button type="button" data-tag="${esc(t)}" title="Show ${esc(t)} servers">${esc(t)}</button>`).join("")}</div>` : ""}</section>
        <section><h2>Compatible versions</h2>${versionsHtml(s.versions)}</section>
        <section id="spMotdBox" hidden><h2>Message from the server</h2><div class="sp-motd" id="spMotd"></div></section>
        <section id="spWhoBox" hidden><h2>Playing now</h2><div class="sp-who" id="spWho"></div></section>
      </div>
      <aside class="sp-info"><h2>Server info</h2><dl>
        ${stat("spStatus", "Status", "Checking…")}${s.versions ? stat("spVers", "Versions", esc(s.versions.text)) : ""}${stat("spPlayers", "Players", Number(s.players || 0).toLocaleString())}${stat("spPing", "Response time", "Checking…")}${stat("spSoft", "Server software", "Checking…")}</dl>
        <p class="muted sm">${list.updated ? `List updated ${ago(Date.parse(list.updated))}.` : ""}</p>
        ${listing ? `<a class="btn" href="${esc(listing)}" target="_blank" rel="noopener noreferrer">${ICON.open}See it on ${esc(new URL(listing).hostname.replace(/^www\./, ""))}</a>` : ""}</aside></div>
      ${like.length ? `<section class="sp-like"><h2>Similar servers</h2><div class="partners">${like.map(x => `<a class="partner" href="${serverHref(x)}"><span class="ic">${serverIcon(x)}</span><span class="tx"><b>${esc(x.name)}</b><small><i></i>${Number(x.players || 0).toLocaleString()} online</small></span></a>`).join("")}</div></section>` : ""}`;
    $$(".ic", page).forEach(iconFallback);
    if (banner) $(".sp-ban", page).onerror = e => e.target.remove();
    $("#spJoin").onclick = () => joinServer(s.address, s.name);
    $("#spCopy").onclick = () => { navigator.clipboard?.writeText(s.address).catch(() => {}); toast("Address copied"); };
    $$("[data-tag]", page).forEach(b => b.onclick = () => { $("#svSearch").value = b.dataset.tag; svScroll = 0; location.hash = "#servers"; });

    const box = $(".sp-info", page), live = await askServer(s.address);
    if (!box.isConnected) return; /* another page was opened meanwhile */
    const put = (id, v) => { if (v) $("#" + id).textContent = v; else $("#" + id).parentElement.remove(); };
    /* no answer doesn't mean it's down (some servers turn this off), so the list's word stands */
    $("#spStatus").innerHTML = `<span class="pl">● Online</span>`;
    put("spPing", live && live.ms + " ms");
    put("spSoft", live && live.soft);
    if (!live) return;
    if (live.online != null) put("spPlayers", live.online.toLocaleString() + (live.max > 0 ? " / " + live.max.toLocaleString() : ""));
    if (live.motd.some(l => mcPlain(l).trim())) { $("#spMotd").innerHTML = live.motd.map(l => `<div>${mcText(l) || "&nbsp;"}</div>`).join(""); $("#spMotdBox").hidden = false; }
    const who = live.players.map(p => mcPlain(p).trim()).filter(Boolean);
    if (who.length) { $("#spWho").innerHTML = who.map(p => `<span>${esc(p)}</span>`).join(""); $("#spWhoBox").hidden = false; }
  }

  /* The versions a server can be joined with, from the server list: {text, ranges: [[from, to], ...]}, null = no limit. Feather Launcher's
     scripts/server-versions.mjs reads them from what the server's owner wrote, so many servers don't have them. */
  function versionsHtml(vs) {
    if (!vs || !Array.isArray(vs.ranges)) return `<p class="sp-note">This server doesn't say which versions work. Most Eaglercraft servers are made for 1.8.8.</p>`;
    const ok = VERSION_GROUPS.flatMap(g => g.items).filter(v => vs.ranges.some(([a, b]) => (a == null || verCmp(v.id, a) >= 0) && (b == null || verCmp(v.id, b) <= 0)));
    return (ok.length ? `<div class="sp-vers">${ok.map(v => `<span>${esc(v.id)}</span>`).join("")}</div>` : "")
      + `<p class="sp-note">${ok.length ? "" : "None of the versions on Nexus match. "}The server's owner lists: ${esc(vs.text)}.</p>`;
  }
  /* compares only the parts b has, so 1.8.8 counts as 1.8 */
  function verCmp(a, b) {
    const x = a.split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < y.length; i++) if ((x[i] || 0) !== y[i]) return (x[i] || 0) - y[i];
    return 0;
  }

  /* Eaglercraft servers answer "Accept: MOTD" on their WebSocket with their message, player count and some of the players' names.
     null if there's no answer in 6 seconds. */
  function askServer(addr) {
    return new Promise(done => {
      let ws, t0 = 0;
      const end = r => { clearTimeout(timer); try { ws && ws.close(); } catch (e) {} done(r); };
      const timer = setTimeout(() => end(null), 6000);
      try { ws = new WebSocket(addr); } catch (e) { return end(null); }
      ws.onopen = () => { t0 = performance.now(); ws.send("Accept: MOTD"); };
      ws.onmessage = m => {
        if (typeof m.data !== "string") return; /* the icon */
        try {
          const j = JSON.parse(m.data), d = j.data;
          if (!d || typeof d !== "object") return end(null);
          const num = v => v != null && Number.isFinite(+v) ? +v : null, strs = (v, n) => (Array.isArray(v) ? v : []).filter(x => typeof x === "string").slice(0, n).map(x => x.slice(0, 300));
          end({ms: Math.max(1, Math.round(performance.now() - t0)), online: num(d.online), max: num(d.max), motd: strs(d.motd, 2), players: strs(d.players, 40), soft: typeof j.vers === "string" ? j.vers.slice(0, 60) : ""});
        } catch (e) { end(null); }
      };
      ws.onerror = ws.onclose = () => end(null);
    });
  }
  /* Minecraft's colour codes (§a, §l...) as HTML, or taken out */
  const MC = {0: "#555", 1: "#5b5bff", 2: "#0a0", 3: "#0aa", 4: "#d33", 5: "#c3c", 6: "#fa0", 7: "#aaa", 8: "#777", 9: "#77f", a: "#5f5", b: "#5ff", c: "#f55", d: "#f5f", e: "#ff5", f: "#fff"};
  const mcPlain = t => t.replace(/§./g, "").replace(/§$/, "");
  function mcText(t) {
    let color = "", bold = false;
    return t.split(/(§.)/).map(x => {
      const c = /^§.$/.test(x) ? x[1].toLowerCase() : "";
      if (!c) return x ? `<span style="${color ? "color:" + color + ";" : ""}${bold ? "font-weight:700" : ""}">${esc(x)}</span>` : "";
      if (MC[c]) { color = MC[c]; bold = false; } else if (c === "l") bold = true; else if (c === "r") { color = ""; bold = false; }
      return "";
    }).join("");
  }

  /* ================= GALLERY (IndexedDB "nexus-gallery") ================= */
  const NGallery = (() => {
    let dbp;
    const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open("nexus-gallery", 1); r.onupgradeneeded = () => r.result.createObjectStore("shots", {keyPath: "id"}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("shots", mode); const s = t.objectStore("shots"); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); };
    return {
      all: () => tx("readonly", s => s.getAll()).then(r => r || []),
      add: shot => tx("readwrite", s => s.put(shot)),
      del: id => tx("readwrite", s => s.delete(id)),
      clear: () => tx("readwrite", s => s.clear()),
      bytes: async () => (await NGallery.all()).reduce((n, x) => n + (x.size || 0), 0)
    };
  })();
  window.NGallery = NGallery;
  const GF = {view: "grid", sort: "new", ver: "", days: 0, day: ""};
  let urls = [];
  let calMonth = null;
  async function paintGallery() {
    let shots = await NGallery.all().catch(() => []);
    const total = shots.reduce((n, x) => n + x.size, 0);
    $("#gaUsed").innerHTML = shots.length ? `${shots.length} screenshot${shots.length > 1 ? "s" : ""} in this browser<br><small>${mb(total)} used</small>` : "";
    /* version chips */
    const vers = [...new Set(shots.map(s => s.ver).filter(Boolean))];
    $("#gfVer").innerHTML = vers.length ? vers.map(v => `<button type="button" data-v="${esc(v)}" class="${GF.ver === v ? "on" : ""}">${esc(verName(v))}</button>`).join("") : `<span class="muted sm">Screenshots added while a version is open get its name.</span>`;
    $$("#gfDate [data-d]").forEach(b => b.classList.toggle("on", +b.dataset.d === GF.days));
    paintCal(shots);
    const q = ($("#gaSearch").value || "").toLowerCase();
    shots = shots.filter(s => (!q || (s.name + " " + (s.ver ? verName(s.ver) : "")).toLowerCase().includes(q)) && (!GF.ver || s.ver === GF.ver) &&
      (!GF.days || s.at > Date.now() - GF.days * 86400000) && (!GF.day || new Date(s.at).toDateString() === GF.day));
    shots.sort((a, b) => GF.sort === "old" ? a.at - b.at : GF.sort === "size" ? b.size - a.size : b.at - a.at);
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    const g = $("#gagrid"); g.className = "gagrid " + (GF.view === "grid" ? "" : GF.view);
    if (!shots.length) {
      g.className = "gagrid list";
      const none = !total;
      g.innerHTML = `<div class="empty" style="grid-column:1/-1;background:none;border:0"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="15" height="14" rx="3"/><path d="m3.5 16 4.5-4 4 3.5 3-2.5 3.5 3M15 9l5-5M17.5 3.5l3 3"/></svg>
        <b>${none ? "Your Gallery is empty." : "No screenshots match."}</b><span>${none ? "Press <b>F2</b> in-game to capture your first memory, then drop it here!" : "Try clearing a filter on the right."}</span>
        ${none ? `<span class="mini">Think this is a mistake?</span><label class="btn">${ICON.folder}Add screenshots<input type="file" accept="image/*" multiple hidden data-add></label>` : `<button class="btn" data-reset style="margin-top:20px">Clear filters</button>`}</div>`;
      return;
    }
    g.innerHTML = shots.map(s => { const u = URL.createObjectURL(s.blob); urls.push(u); return `<div class="gi" data-id="${esc(s.id)}"><img src="${u}" alt="" loading="lazy"><span class="meta">${s.ver ? esc(verName(s.ver)) + "<br>" : ""}${esc(new Date(s.at).toLocaleString([], {day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"}))}${GF.view !== "grid" ? " · " + mb(s.size) + " · " + esc(s.name) : ""}</span>
      <span class="acts"><button title="Delete" data-a="del">${ICON.trash}</button><button title="Copy" data-a="copy">${ICON.copy}</button><button title="Download" data-a="dl">${ICON.dl}</button></span></div>`; }).join("");
  }
  function paintCal(shots) {
    const now = new Date(); calMonth = calMonth || new Date(now.getFullYear(), now.getMonth(), 1);
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const start = new Date(y, m, 1 - ((new Date(y, m, 1).getDay() + 6) % 7));
    const has = new Set(shots.map(s => new Date(s.at).toDateString()));
    let cells = "";
    for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const k = d.toDateString();
      cells += `<button type="button" data-day="${k}" class="${d.getMonth() !== m ? "out" : ""} ${has.has(k) ? "has" : ""} ${GF.day === k ? "on" : ""}">${d.getDate()}</button>`; }
    $("#gfCal").innerHTML = `<div class="cal-h"><button type="button" data-m="-1">‹</button><span>${calMonth.toLocaleString([], {month: "long", year: "numeric"})}</span><button type="button" data-m="1">›</button></div>
      <div class="cal-g">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<span>${d}</span>`).join("")}${cells}</div>`;
  }
  async function addShots(files) {
    const cur = window.NGame && NGame.current();
    let n = 0;
    for (const f of files) { if (!/^image\//.test(f.type)) continue; await NGallery.add({id: Date.now() + "-" + Math.random().toString(36).slice(2, 8), name: f.name, blob: f, size: f.size, at: f.lastModified || Date.now(), ver: cur ? cur.id : ""}); n++; }
    if (n) toast(`Added ${n} screenshot${n > 1 ? "s" : ""}`);
    paintGallery();
  }
  $("#gaFile").onchange = e => { addShots([...e.target.files]); e.target.value = ""; };
  $("#gagrid").addEventListener("change", e => { if (e.target.matches("[data-add]")) { addShots([...e.target.files]); e.target.value = ""; } });
  $("[data-view=gallery]").addEventListener("dragover", e => e.preventDefault());
  $("[data-view=gallery]").addEventListener("drop", e => { e.preventDefault(); addShots([...e.dataTransfer.files]); });
  $("#gaSearch").oninput = paintGallery;
  $("#gagrid").onclick = async e => {
    if (e.target.closest("[data-reset]")) { Object.assign(GF, {ver: "", days: 0, day: ""}); $("#gaSearch").value = ""; paintGallery(); return; }
    const it = e.target.closest(".gi"); if (!it) return;
    const shot = (await NGallery.all()).find(s => s.id === it.dataset.id); if (!shot) return;
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "del") { await NGallery.del(shot.id); paintGallery(); toast("Deleted"); return; }
    if (a === "dl") { const l = document.createElement("a"); l.href = URL.createObjectURL(shot.blob); l.download = shot.name || "screenshot.png"; l.click(); return; }
    if (a === "copy") { try { const png = shot.blob.type === "image/png" ? shot.blob : await new Promise(ok => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); c.toBlob(ok, "image/png"); }; i.src = URL.createObjectURL(shot.blob); }); await navigator.clipboard.write([new ClipboardItem({"image/png": png})]); toast("Copied"); } catch (err) { toast("Your browser can't copy pictures"); } return; }
    openModal(`<div style="position:relative;max-width:92vw;max-height:88vh"><button class="modal-x" data-close style="background:rgba(0,0,0,.6);color:#fff">${ICON.x}</button><img src="${it.querySelector("img").src}" alt="" style="max-width:92vw;max-height:88vh;border-radius:10px;display:block"></div>`);
  };
  $("#gfView").onclick = e => { const b = e.target.closest("[data-v]"); if (b) { GF.view = b.dataset.v; $$("#gfView button").forEach(x => x.classList.toggle("on", x === b)); paintGallery(); } };
  $("#gfSort").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { GF.sort = b.dataset.s; $$("#gfSort button").forEach(x => x.classList.toggle("on", x === b)); paintGallery(); } };
  $("#gfVer").onclick = e => { const b = e.target.closest("[data-v]"); if (b) { GF.ver = GF.ver === b.dataset.v ? "" : b.dataset.v; paintGallery(); } };
  $("#gfDate").onclick = e => { const b = e.target.closest("[data-d]"); if (b) { GF.days = GF.days === +b.dataset.d ? 0 : +b.dataset.d; GF.day = ""; paintGallery(); } };
  $("#gfCal").onclick = e => {
    const m = e.target.closest("[data-m]"); if (m) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + +m.dataset.m, 1); paintGallery(); return; }
    const d = e.target.closest("[data-day]"); if (d) { GF.day = GF.day === d.dataset.day ? "" : d.dataset.day; GF.days = 0; paintGallery(); }
  };

  /* ---------- shared ---------- */
  /* the 3D viewer (~470 KB) for Home and the Locker: not with the launcher, so that's ready first */
  let svLoad = null;
  const load3D = () => svLoad || (svLoad = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "vendor/skinview3d.bundle.js"; s.async = true;
    s.onload = ok; s.onerror = () => { svLoad = null; no(new Error("viewer didn't load")); };
    document.head.appendChild(s);
  }));
  window.N = {load3D, $, $$, esc, load, save, mb, ago, ICON, S, toast, notify, openModal, closeModal, paintMe, paintLaunch, paintHome, route, drawHead, mySkin, setName, nameError, buildOf, verLabel, paintBell, closePops, authModal, askNick, getServers};

  /* scale the whole launcher like a fixed-size desktop window (designed at 2000x1133) */
  function fit() {
    const w = innerWidth, h = innerHeight;
    const z = w > 980 ? Math.min(w / 2000, h / 1133) : 1;
    document.documentElement.style.zoom = z === 1 ? "" : String(Math.max(z, .5));
  }
  addEventListener("resize", fit); fit();

  /* Full screen button at the top right, on the website and in the installed app.
     Installed app (manifest.webmanifest) with the title bar hidden ("window-controls-overlay"): the top of Nexus
     becomes the bar you drag the window by and the system's own buttons stay where the system puts them. Where
     they are on the left (Mac), Nexus adds Close next to Full screen; a web page can't minimise its window. */
  const WCO = matchMedia("(display-mode: window-controls-overlay)");
  function appMode() {
    const on = WCO.matches, wco = navigator.windowControlsOverlay;
    document.documentElement.classList.toggle("app-wco", on);
    let left = false;
    if (on && wco && wco.getTitlebarAreaRect) { const r = wco.getTitlebarAreaRect(); left = r.x > 0;
      /* keeps the top bar clear of Windows' own buttons at the top right */
      $("#win").style.setProperty("--sysbtns", Math.max(0, innerWidth - r.x - r.width) / (parseFloat(document.documentElement.style.zoom) || 1) + "px");
      /* and the Mac's at the top left, when there's no sidebar under them (float-nav) */
      $("#win").style.setProperty("--sysleft", r.x / (parseFloat(document.documentElement.style.zoom) || 1) + "px"); }
    /* Full screen everywhere: on the website and in the installed app it hides the browser's or Chrome's app bar
       (the Mac's green button keeps that bar, a page's own full screen doesn't). Close only with the title bar
       hidden on a Mac. With the title bar hidden on Windows, its own buttons already sit at the top right. */
    $("#appCtl").hidden = !document.fullscreenEnabled || (on && !left && !document.fullscreenElement);
    $("#acClose").hidden = !(on && left);
  }
  const FS_IN = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', FS_OUT = '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>';
  document.addEventListener("fullscreenchange", () => {
    const fs = !!document.fullscreenElement, b = $("#acFull");
    b.querySelector("svg").innerHTML = fs ? FS_OUT : FS_IN;
    b.title = fs ? "Exit full screen" : "Full screen";
    appMode();
  });
  WCO.addEventListener("change", appMode);
  if (navigator.windowControlsOverlay) navigator.windowControlsOverlay.addEventListener("geometrychange", appMode);
  $("#acFull").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  $("#acClose").onclick = () => window.close();
  /* opened as the installed app: js/install.js then says so */
  if (WCO.matches || matchMedia("(display-mode: standalone)").matches) try { localStorage.setItem("nexus.installed", "1"); } catch (e) {}
  appMode();

  /* boot */
  document.addEventListener("DOMContentLoaded", () => {
    paintMe(); paintBell(); paintNet(); route(); firstRun();
    if (S.name && !openAsked() && window.NImport) NImport.maybeAsk();
    (window.FSkins ? FSkins.ready : Promise.resolve()).then(paintMe);
  });
})();
