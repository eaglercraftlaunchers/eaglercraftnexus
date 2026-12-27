/* ============================================================
   EAGLERCRAFT NEXUS: the move to Cloudflare. Nexus's address is NEW; eaglercraftlaunchers.github.io/eaglercraftnexus/ is
   the old one, and still works. This only does something there.
   Browsers keep each address's saved data apart, so worlds, skins and settings don't show up at the new address by
   themselves. A bar at the bottom offers "Move my stuff": it opens NEW/move.html (js/movein.js) and sends it everything
   saved here. Nothing is deleted here. Not sent: the sign-in, saved game files (downloaded again there), and the "installed" mark.
   The bar only shows once Nexus really answers at the new address. ?move=1 (from Settings > Import there) opens it straight away.
   ============================================================ */
(function () {
  const NEW = "https://eaglercraftnexus.pages.dev";
  if (location.hostname !== "eaglercraftlaunchers.github.io") return;
  const HIDE = "nexus.moveHide", MOVED = "nexus.moved", DAYS = 3;
  const N = window.N, host = new URL(NEW).host;
  /* the sign-in (Firebase), marks that only make sense at this address, and the name/skin mark, so they're written again there */
  const SKIP_KEY = /^(eagsync\.|firebase:|nexus\.(installed|games|moveHide|moved|movedWorlds)$|featherapp\.skinApplied$)/, SKIP_DB = /^firebase/i;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const asked = new URLSearchParams(location.search).has("move");

  start().catch(() => {});
  async function start() {
    if (!asked && Date.now() < +(get(HIDE) || 0)) return;
    const m = await fetch(NEW + "/manifest.webmanifest", {cache: "no-store"}).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!m || m.name !== "Eaglercraft Nexus") { if (asked) N.toast("The new address isn't open yet"); return; }
    if (asked) offer(); else bar();
  }

  function bar() {
    const moved = get(MOVED), d = document.createElement("div");
    d.className = "move-bar"; d.setAttribute("role", "status");
    d.innerHTML = `<span>${moved ? "You moved to" : "Nexus has a new address:"} <b>${host}</b></span>
      ${moved ? `<a class="btn btn-acc" href="${NEW}/launcher.html">Open it</a>` : `<button class="btn btn-acc" type="button" data-go>Move my stuff</button>`}
      <button class="btn" type="button" data-later>Later</button>`;
    d.querySelector("[data-later]").onclick = () => { d.remove(); set(HIDE, String(Date.now() + DAYS * 864e5)); };
    const go = d.querySelector("[data-go]"); if (go) go.onclick = () => { d.remove(); offer(); };
    document.body.append(d);
  }

  function offer() {
    const box = N.openModal(`<div class="up-pop imp-pop"><button class="modal-x" data-close>${N.ICON.x}</button>
      <h2>Move to ${host}</h2>
      <p style="margin:0">Your worlds, username, skins, screenshots and game settings in this browser are copied to the new address. Nothing here is deleted.</p>
      <p class="muted" style="margin:0" id="mvMsg">Quit any game you have open first, and keep this tab open until it's done. You'll need to sign in again there.</p>
      <div class="imp-btns"><button class="btn" data-close>Not now</button><button class="btn btn-acc" id="mvGo">Move my stuff</button></div></div>`);
    const msg = t => { const m = N.$("#mvMsg", box); if (m) m.textContent = t; };
    N.$("#mvGo", box).onclick = async () => {
      const win = window.open(NEW + "/move.html", "nexusMove");
      if (!win) return msg("Your browser blocked the new tab. Allow pop-ups for this site and try again.");
      N.$("#mvGo", box).disabled = true;
      msg("Moving. Keep this tab open; the new tab shows how far it is.");
      try {
        const failed = await send(win);
        if (!failed.length) set(MOVED, String(Date.now()));
        msg(failed.length ? "Finished, but some things couldn't be moved. The new tab says which. You can press the button to try again." : "Done. Use the new tab from now on; you can close this one.");
      } catch (e) { console.warn("[nexus move]", e); msg("The move stopped: " + (e && e.message || e) + ". Press the button to try again; nothing was lost."); }
      N.$("#mvGo", box) && (N.$("#mvGo", box).disabled = false);
    };
  }

  /* ---------- sending ---------- */
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  /* waits for one message of that type from the new tab */
  function hear(win, type) {
    return new Promise((ok, no) => {
      const stop = () => { clearInterval(t); removeEventListener("message", on); };
      const on = e => { if (e.origin === NEW && e.source === win && e.data && e.data.type === type) { stop(); ok(e.data); } };
      const t = setInterval(() => { if (win.closed) { stop(); no(new Error("the new tab was closed")); } }, 500);
      addEventListener("message", on);
    });
  }
  /* opens a database that's there already; its shape, so the new address can make the same one */
  async function shape(name) {
    const db = await req(indexedDB.open(name));
    const names = [...db.objectStoreNames];
    if (!names.length) { db.close(); return null; }
    const tx = db.transaction(names);
    const stores = names.map(n => { const s = tx.objectStore(n);
      return {name: n, keyPath: s.keyPath, autoIncrement: s.autoIncrement, indexes: [...s.indexNames].map(i => { const x = s.index(i); return {name: i, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry}; })}; });
    return {db, version: db.version, stores};
  }

  async function send(win) {
    const failed = [];
    let lost = [];
    const post = async (type, d) => { const ok = hear(win, "nexus-move-ok"); win.postMessage(Object.assign({type: "nexus-move-" + type}, d), NEW); lost = (await ok).failed || []; };
    await hear(win, "nexus-move-ready");

    const keys = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!SKIP_KEY.test(k)) keys[k] = localStorage.getItem(k); }
    await post("keys", {keys, text: "Settings and Locker", part: .02, what: "some settings"});

    const worlds = await FWorlds.list();
    const names = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(n => n && !SKIP_DB.test(n)) : [...new Set(worlds.map(w => w.db))];
    const dbs = [];
    for (const n of names) {
      try { const s = await shape(n); if (s) { dbs.push(Object.assign(s, {name: n})); await post("schema", {db: n, version: s.version, stores: s.stores}); } }
      catch (e) { console.warn("[nexus move]", n, e); failed.push("some game settings"); }
    }
    for (let i = 0; i < worlds.length; i++) {
      const w = worlds[i];
      try {
        const {blob} = await FWorlds.pack(w);
        await post("world", {world: {id: w.id, name: w.name, played: w.played}, blob, what: "the world " + w.name, text: `World ${i + 1} of ${worlds.length}: ${w.name}`, part: .05 + .6 * i / worlds.length});
      } catch (e) { if (win.closed) throw e; console.warn("[nexus move]", w.name, e); failed.push("the world " + w.name); }
    }
    /* the rest of every database, without the worlds that just went */
    for (let i = 0; i < dbs.length; i++) {
      const {db, name, stores} = dbs[i], roots = worlds.filter(w => w.db === name).map(w => w.root);
      const inWorld = k => { const p = Array.isArray(k) ? k[0] : k; return typeof p === "string" && roots.length > 0 && (/(^|\/)worlds(_list)?\.txt$/.test(p) || roots.some(r => p === r || p.startsWith(r + "/"))); };
      const what = name === "nexus-gallery" ? "some screenshots" : "some game settings";
      try {
        for (const s of stores) {
          const all = (await req(db.transaction(s.name).objectStore(s.name).getAllKeys())).filter(k => !inWorld(k));
          let recs = [], size = 0;
          const flush = async () => { if (recs.length) await post("records", {db: name, store: s.name, recs, what, text: "Game settings, resource packs and screenshots", part: .65 + .33 * i / dbs.length}); recs = []; size = 0; };
          for (const k of all) {
            const v = await req(db.transaction(s.name).objectStore(s.name).get(k));
            recs.push({k, v});
            const b = v && (v.data || v.blob || v); size += b && (b.byteLength || b.size) || 1000;
            if (size > 8e6 || recs.length >= 300) await flush();
          }
          await flush();
        }
      } catch (e) { if (win.closed) throw e; console.warn("[nexus move]", name, e); failed.push(what); }
      finally { db.close(); }
    }
    await post("end", {failed});
    return lost;
  }
})();
