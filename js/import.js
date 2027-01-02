/* ============================================================
   EAGLERCRAFT NEXUS: Import from Feather Launcher.
   Browsers keep each site's saved data apart, and Feather Launcher lives on featherlauncher.pages.dev, so Nexus
   can't read what Feather saved. Instead Nexus opens a small window on Feather's site (nexus-import.html in
   eaglercraftlaunchers/featherlauncher), which reads Feather's data in this browser and sends it back to this window
   only, and only when Feather in this browser is signed in to the same account as Nexus (the player can sign in
   there, in that window). That keeps someone else's Feather data on a shared computer out of your Nexus, and gives
   players a reason to make an account. Signed out of Nexus: the import asks them to sign up or sign in first.
   The player then ticks what to bring in:
     - username and skin (the same "eag.name" / "eag.skin" keys Nexus uses)
     - singleplayer worlds, added to the same game databases here (js/fworlds.js); a world whose folder is taken
       comes in as a copy named "<world> (Feather)", so nothing in Nexus is deleted
     - each game's settings, server list and relays ("<namespace>.g" / ".s" / ".r")
     - recently played and favourite versions, which go into Recent on Home
   Downloaded game files aren't imported: Nexus downloads its own copies.
   First visit: a popup asks once (nexus.featherAsked). Settings > Import runs it again any time.
   ============================================================ */
(function () {
  const N = window.N;
  if (!N) return;
  const {$, $$, esc, load, save, toast, openModal, closeModal} = N;
  const FEATHER = "https://featherlauncher.pages.dev", PAGE = FEATHER + "/nexus-import.html", ASKED = "nexus.featherAsked";
  const SI = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
  const IC = {
    feather: SI('<path d="M20 4c-6 0-11 4-12.5 10L6 20M8.5 14.5H14M10 11h6.5"/>'),
    user: SI('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>'),
    world: SI('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5S9.5 5.9 12 3.5z"/>'),
    gear: SI('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
    clock: SI('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    no: SI('<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>')
  };
  const mb = n => n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const cleanName = n => String(n || "").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 16);

  /* what the first popup and the Settings tab promise; keep in step with apply() */
  const WHAT_HTML = `<ul class="imp-what">
      <li>${IC.user}<span><b>Username and skin</b>The name and skin you picked in Feather.</span></li>
      <li>${IC.world}<span><b>Singleplayer worlds</b>Copied in. If you already have a world with the same name, Feather's comes in as a copy, so nothing in Nexus is deleted.</span></li>
      <li>${IC.gear}<span><b>Game settings and servers</b>Each version's controls, video and sound settings, plus its saved server list.</span></li>
      <li>${IC.clock}<span><b>Recently played and favourite versions</b>They show up under Recent on Home (Singleplayer).</span></li>
      <li class="no">${IC.no}<span><b>Not imported</b>Downloaded game files (Nexus downloads its own) and Feather-only settings like its theme.</span></li>
    </ul>
    <p class="muted sm" style="margin:0">You need to be signed in to Nexus and Feather with the same account, so nobody else's stuff ends up in your Nexus. You pick exactly what comes in before anything changes.</p>`;

  /* ---------- first visit ---------- */
  /* The popup is only for people moving over from Feather. Nexus and Feather are different sites, so Nexus can't look
     at what Feather saved in this browser until the player opens the import window. It goes by the account instead:
     FeatherLauncher marks every account that's been signed in there (js/account.js, usedFeather), so a signed-in player
     whose account has never been on Feather isn't asked. Signed out, Nexus can't tell; the popup then only speaks to
     Feather players ("Moving over from Feather Launcher?") and asks them to sign up, since importing needs an account. */
  let asking = false;
  async function maybeAsk() {
    if (asking || localStorage.getItem(ASKED) || !N.S.name) return;
    asking = true;
    await new Promise(r => setTimeout(r, 900));
    const a = window.NX_ACCOUNT;
    for (let i = 0; i < 20 && a && !a.ready; i++) await new Promise(r => setTimeout(r, 250));
    let used = true;
    if (me() && a.usedFeather) { try { used = await a.usedFeather(); } catch (e) { console.warn("[import]", e); used = false; } }
    asking = false;
    if (!used) return;   /* not marked "asked": if they use Feather later, they're offered it next time */
    if (!localStorage.getItem(ASKED) && $("#scrim").hidden && $("#login").hidden) ask();
  }
  function ask() {
    const box = openModal(`<div class="up-pop imp-pop">
      <button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Moving over from Feather Launcher?</h2>
      <p class="muted" style="margin:0">Import now and pick up where you left off. Here's what comes over from Feather in this browser:</p>
      ${WHAT_HTML}
      <div class="imp-btns"><button class="btn" id="impNo">No thanks</button><button class="btn btn-acc" id="impYes">${me() ? "Import now" : "Sign up and import"}</button></div>
      <p class="muted sm" style="margin:0">Changed your mind later? It's in Settings, under Import.</p></div>`);
    const mark = v => { try { localStorage.setItem(ASKED, v); } catch (e) {} };
    mark("asked");
    $("#impNo", box).onclick = () => { mark("no"); closeModal(); };
    $("#impYes", box).onclick = () => { mark("yes"); start(); };
  }

  /* ---------- talking to Feather's window ---------- */
  let session = 0;
  const me = () => { const a = window.NX_ACCOUNT; return a && a.user ? a.user : null; };
  /* signed out of Nexus: a reason to make an account */
  function needAccount() {
    const a = window.NX_ACCOUNT;
    const box = openModal(`<div class="up-pop imp-pop">
      <button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Sign up to import from Feather</h2>
      <p style="margin:0">Importing works when you're signed in to Nexus and Feather with the same account. That way only your own username, skin and worlds come over, even on a shared computer.</p>
      <p class="muted" style="margin:0">Already have a Feather Launcher account? Sign in with it here. ${a && a.error ? "<br><b>Accounts couldn't load.</b> If you use an ad blocker, turn it off for this site and reload." : ""}</p>
      <div class="imp-btns"><button class="btn" data-close>Not now</button><button class="btn" id="impIn">Sign in</button><button class="btn btn-acc" id="impUp">Sign up</button></div></div>`);
    $("#impIn", box).onclick = () => N.authModal("in", start);
    $("#impUp", box).onclick = () => N.authModal("up", start);
  }
  /* What Feather saved on the account (Firebase, users/<uid>): username, skin, recently played and favourite versions.
     This comes from any device, with no Feather sign-in in this browser. */
  async function fromAccount() {
    const a = window.NX_ACCOUNT;
    let s = {};
    try { s = (a && a.cloud && await a.cloud()) || {}; } catch (e) { console.warn("[import] account", e); }
    const json = v => { try { return JSON.parse(v); } catch (e) { return null; } };
    return {name: s["eag.name"] || "", skin: json(s["eag.skin"]), recent: json(s["eag.recent"]) || [], favs: json(s["eag.favs"]) || [], keys: {}, worlds: []};
  }
  /* Worlds and each game's settings, servers and relays aren't on the account: Feather keeps them in the browser it
     was played in. Those come through Feather's small window, and only when Feather there is signed in to the same
     account (so on a shared computer nobody gets someone else's worlds). */
  async function start() {
    const user = me();
    if (!user) return needAccount();
    const my = ++session;
    const win = window.open(PAGE, "nexusFeatherImport", "popup,width=480,height=420");
    const box = openModal(`<div class="up-pop imp-pop">
      <button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Getting your Feather data…</h2>
      <div class="imp-wait"><i class="imp-spin"></i><span id="impMsg">Getting what's saved on your account, and opening Feather Launcher in a small window for the worlds and game settings kept in this browser.</span></div>
      <div class="imp-btns"><button class="btn" id="impSkip">Skip worlds, just use my account</button></div></div>`);
    const acc = fromAccount();
    const accountOnly = async why => {
      const d = await acc;
      if (my !== session) return;
      d.note = why;
      review(d);
    };
    let got = false, idle;
    const bump = () => { clearTimeout(idle); idle = setTimeout(() => fail("Feather didn't answer, so worlds and game settings from this browser weren't included."), 30000); };
    const stop = () => { clearTimeout(idle); clearInterval(watch); removeEventListener("message", onMsg); removeEventListener("nexus:modalclose", onClose); };
    /* the browser part didn't work: still offer what's on the account */
    const fail = t => { if (my !== session) return; stop(); got = true; try { win && win.close(); } catch (e) {} accountOnly(t); };
    $("#impSkip", box).onclick = () => fail("Worlds and game settings from this browser were skipped.");
    if (!win) { setTimeout(() => fail("Your browser blocked the small Feather window, so worlds and game settings from this browser weren't included. Allow pop-ups for this site to bring those too."), 0); }
    const onClose = () => { if (!got) { stop(); session++; try { win.close(); } catch (e) {} } };
    const onMsg = e => {
      if (e.origin !== FEATHER || my !== session || !e.data) return;
      const d = e.data;
      if (d.type === "feather-export-ready") { bump(); try { e.source.postMessage({type: "nexus-import-hello", uid: user.uid, email: user.email, via: user.via === "email" ? "email" : "google"}, FEATHER); } catch (err) {} }
      else if (d.type === "feather-export-waiting") { clearTimeout(idle); const m = $("#impMsg", box); if (m) m.textContent = String(d.text || "Sign in to Feather in the small window."); }
      else if (d.type === "feather-export-denied") fail("Sign in to Nexus first, then import again.");
      else if (d.type === "feather-export-progress") { bump(); const m = $("#impMsg", box); if (m) m.textContent = String(d.text || ""); }
      else if (d.type === "feather-export-error") fail("Feather couldn't read its data: " + String(d.error || "unknown error"));
      else if (d.type === "feather-export") {
        got = true; stop();
        const now = me();
        if (!now || d.uid !== user.uid || now.uid !== user.uid) return problem("Feather sent data for a different account than the one you're signed in to here, so nothing was imported.");
        acc.then(a => {
          if (my !== session) return;
          /* this browser's Feather data wins; the account fills in what it doesn't have */
          for (const k of ["name", "skin"]) if (!d[k]) d[k] = a[k];
          d.recent = [...(d.recent || []), ...a.recent]; d.favs = [...(d.favs || []), ...a.favs];
          review(d);
        });
      }
    };
    const watch = setInterval(() => { if (win && win.closed && !got) fail("The Feather window was closed, so worlds and game settings from this browser weren't included."); }, 600);
    addEventListener("message", onMsg);
    addEventListener("nexus:modalclose", onClose);
    bump();
  }
  function problem(text) {
    const box = openModal(`<div class="up-pop imp-pop">
      <button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Import from Feather</h2><p style="margin:0">${esc(text)}</p>
      <div class="imp-btns"><button class="btn" data-close>Close</button><button class="btn btn-acc" id="impRetry">Try again</button></div></div>`);
    $("#impRetry", box).onclick = start;
  }

  /* ---------- picking what to bring in ---------- */
  const labelOf = ns => {
    const t = window.FSkins && FSkins.TARGETS.find(x => x.ns === ns);
    return t ? t.label : ns.replace(/^_/, "");
  };
  async function review(d) {
    const items = [];
    const curName = N.S.name;
    const name = cleanName(d.name);
    if (name && name !== curName) items.push({k: "name", value: name, icon: IC.user, t: `Username: ${esc(name)}`, s: curName ? `Replaces ${esc(curName)}.` : ""});
    const cur = window.FSkins && FSkins.saved();
    if (d.skin && typeof d.skin.png === "string" && d.skin.png.startsWith("data:image/") && (!cur || cur.png !== d.skin.png))
      items.push({k: "skin", value: d.skin, icon: `<span class="imp-skin" style="background-image:url('${esc(d.skin.png)}')"></span>`, t: "Skin" + (d.skin.name ? ": " + esc(d.skin.name) : ""), s: cur ? "Replaces your current skin." : ""});
    for (const w of d.worlds || []) {
      if (!w || !w.blob || !w.meta) continue;
      const m = w.meta;
      let taken = false; try { taken = await FWorlds.exists(m); } catch (e) {}
      items.push({k: "world", value: w, icon: IC.world, t: "World: " + esc(m.name || m.folder),
        s: [esc(m.version || m.label || ""), mb(m.size || w.blob.size)].filter(Boolean).join(" · ") + (taken ? `. You already have a world in that spot, so this comes in as “${esc((m.name || m.folder) + " (Feather)")}”.` : "")});
    }
    const byNs = {};
    for (const [k, v] of Object.entries(d.keys || {})) {
      const m = /^(_eaglercraft[\w.-]*)\.([gsr])$/.exec(k);
      if (!m || typeof v !== "string" || localStorage.getItem(k) === v) continue;
      (byNs[m[1]] = byNs[m[1]] || {keys: {}}).keys[k] = v;
    }
    for (const [ns, g] of Object.entries(byNs)) {
      const parts = Object.keys(g.keys).map(k => ({g: "settings", s: "servers", r: "relays"})[k.slice(-1)]);
      const has = Object.keys(g.keys).some(k => localStorage.getItem(k) !== null);
      items.push({k: "keys", value: g.keys, icon: IC.gear, t: "Game " + parts.join(", ") + ": " + esc(labelOf(ns)), s: has ? "Replaces what this version has saved in Nexus." : ""});
    }
    const mine = load("nexus.recent", []), have = new Set(mine.map(r => r.id));
    const ids = [...(d.recent || []), ...(d.favs || [])].filter(r => r && r.k !== "s" && window.findVersion && findVersion(r.id)).map(r => r.id)
      .filter((id, i, a) => a.indexOf(id) === i && !have.has(id));
    if (ids.length) items.push({k: "recent", value: ids, icon: IC.clock, t: "Recently played and favourite versions", s: ids.map(id => esc(findVersion(id).name)).join(", ")});

    if (!items.length) {
      openModal(`<div class="up-pop imp-pop"><button class="modal-x" data-close>${N.ICON.x}</button>
        <h2>Nothing new to import</h2>
        <p style="margin:0">Your account and Feather in this browser don't have anything Nexus doesn't already have.${d.note ? " " + esc(d.note) : ""}</p>
        <p class="muted sm" style="margin:0">Worlds and game settings stay in the browser Feather was played in. To bring those, open Nexus in that browser and import there.</p>
        <div class="imp-btns"><button class="btn btn-acc" data-close>OK</button></div></div>`);
      return;
    }
    const box = openModal(`<div class="up-pop imp-pop imp-wide">
      <button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Pick what to import</h2>
      <p class="muted" style="margin:0">Found in Feather Launcher. Untick anything you want to leave behind.</p>
      ${d.note ? `<p class="muted sm" style="margin:0">${esc(d.note)} Those stay in the browser Feather was played in.</p>` : ""}
      <div class="mlist imp-list">${items.map((it, i) => `<label class="mrow imp-row"><span class="ico">${it.icon}</span><span class="t"><b>${it.t}</b>${it.s ? `<small>${it.s}</small>` : ""}</span><span class="ck"><input type="checkbox" data-i="${i}" checked></span></label>`).join("")}</div>
      <div class="imp-btns"><button class="btn" id="impAll">Untick all</button><span style="flex:1"></span><button class="btn" data-close>Cancel</button><button class="btn btn-acc" id="impGo">Import selected</button></div></div>`);
    const boxes = () => $$("input[data-i]", box);
    const sync = () => { const n = boxes().filter(c => c.checked).length; $("#impGo", box).disabled = !n; $("#impGo", box).textContent = n ? `Import ${n} selected` : "Nothing selected"; $("#impAll", box).textContent = n === items.length ? "Untick all" : "Tick all"; };
    boxes().forEach(c => c.onchange = sync);
    $("#impAll", box).onclick = () => { const on = boxes().some(c => !c.checked); boxes().forEach(c => c.checked = on); sync(); };
    $("#impGo", box).onclick = () => apply(items.filter((_, i) => boxes()[i].checked), box);
    sync();
  }

  /* ---------- bringing it in ---------- */
  async function apply(picked, box) {
    $$("button, input", box).forEach(b => b.disabled = true);
    $("#impGo", box).textContent = "Importing…";
    const done = [], failed = [];
    for (const it of picked) {
      try {
        if (it.k === "name") { if (await N.setName(it.value)) done.push("username"); else failed.push("username"); }
        else if (it.k === "skin") {
          const rec = {png: it.value.png, slim: !!it.value.slim, name: String(it.value.name || "").slice(0, 40), at: Date.now()};
          localStorage.setItem("eag.skin", JSON.stringify(rec));
          await FSkins.syncAll(rec);
          window.dispatchEvent(new Event("nexus:profile"));
          done.push("skin");
        } else if (it.k === "world") {
          const pk = await FWorlds.unpack(it.value.blob);
          const taken = await FWorlds.exists(pk.meta);
          await FWorlds.restore(pk, taken ? "copy" : "replace", "Feather");
          done.push("world");
        } else if (it.k === "keys") {
          for (const [k, v] of Object.entries(it.value)) localStorage.setItem(k, v);
          done.push("settings");
        } else if (it.k === "recent") {
          const mine = load("nexus.recent", []);
          save("nexus.recent", [...mine, ...it.value.map(id => ({id}))].slice(0, 8));
          done.push("versions");
        }
      } catch (e) {
        console.warn("[nexus import]", it.k, e);
        failed.push(it.k === "world" ? "a world (" + (e && e.message || "error") + ")" : it.k);
      }
    }
    try { localStorage.setItem(ASKED, "imported"); } catch (e) {}
    N.paintMe(); N.paintHome();
    const worlds = done.filter(x => x === "world").length;
    const said = [done.includes("username") && "username", done.includes("skin") && "skin", worlds && worlds + " world" + (worlds > 1 ? "s" : ""),
      done.includes("settings") && "game settings", done.includes("versions") && "versions"].filter(Boolean);
    openModal(`<div class="up-pop imp-pop"><button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>${failed.length ? "Import finished with problems" : "Imported from Feather"}</h2>
      ${said.length ? `<p style="margin:0">Brought in: ${esc(said.join(", "))}.</p>` : ""}
      ${failed.length ? `<p style="margin:0;color:var(--l-red,#e5605f)">Couldn't import: ${esc(failed.join(", "))}. If a game is open in another tab, close it and import again.</p>` : ""}
      ${worlds ? `<p class="muted sm" style="margin:0">Your worlds show up in the Singleplayer list of the version they came from.</p>` : ""}
      <div class="imp-btns"><button class="btn btn-acc" data-close>Done</button></div></div>`);
  }

  /* signing in later (after skipping at first run) can make them eligible */
  addEventListener("nexus:account", () => { if (me()) maybeAsk(); });
  window.NImport = {ask, start, maybeAsk, WHAT_HTML};
})();
