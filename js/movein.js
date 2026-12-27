/* ============================================================
   EAGLERCRAFT NEXUS: moving in from the old address (move.html, the receiving half of js/move.js).
   Only listens to the window that opened it, and only when that window is on the old address.
   Nothing already saved here is replaced: a setting that exists stays, and a world whose folder is taken comes in as a
   copy named "<world> (old address)". A world that was moved before and hasn't been played since is skipped.
   Messages from the old address, each answered with {type: "nexus-move-ok"} so it never sends faster than this can save:
     keys    {keys}                       localStorage
     schema  {db, version, stores}        makes a game's database the way the game made it
     world   {world: {id, name, played}, blob}   one packed world (js/fworlds.js)
     records {db, store, recs: [{k, v}]}  everything else in the databases (resource packs, options, screenshots)
     end     {failed}                     names of what the old address couldn't read
   ============================================================ */
(function () {
  const OLD = "https://eaglercraftlaunchers.github.io", MOVED = "nexus.movedWorlds";
  const $ = id => document.getElementById(id);
  const say = (text, part) => { $("msg").textContent = text; if (part != null) $("bar").firstElementChild.style.width = Math.round(part * 100) + "%"; };
  const failed = [], count = {worlds: 0};
  let begun = false, over = false;

  function finish(title, text) {
    over = true;
    $("t").textContent = title; $("bar").hidden = true; say(text); $("go").hidden = false;
    if (failed.length) { $("bad").hidden = false; $("bad").textContent = "Couldn't move: " + [...new Set(failed)].join(", ") + ". It's still safe at the old address."; }
  }
  if (!window.opener) return finish("Nothing to move yet", "To bring your stuff over, open Nexus at its old address and press Move my stuff.");

  const done = tx => new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error || new Error("cancelled")); });
  function open(name, version, make) {
    return new Promise((ok, no) => {
      const r = indexedDB.open(name, version);
      r.onupgradeneeded = e => { if (make) make(r.result, e.oldVersion); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error("a game is open in another tab"));
    });
  }

  const handle = {
    keys(d) {
      for (const [k, v] of Object.entries(d.keys)) {
        if (localStorage.getItem(k) !== null) continue;
        try { localStorage.setItem(k, v); } catch (e) { failed.push("some settings"); }
      }
    },
    async schema(d) {
      /* already here: left as it is (asking for a lower version than it has would be an error) */
      const have = indexedDB.databases ? (await indexedDB.databases()).some(x => x.name === d.db) : false;
      if (have) return;
      const db = await open(d.db, d.version, (db, from) => {
        if (from) return;
        for (const s of d.stores) {
          const st = db.createObjectStore(s.name, {keyPath: s.keyPath, autoIncrement: s.autoIncrement});
          for (const i of s.indexes) st.createIndex(i.name, i.keyPath, {unique: i.unique, multiEntry: i.multiEntry});
        }
      });
      db.close();
    },
    async world(d) {
      let moved = {}; try { moved = JSON.parse(localStorage.getItem(MOVED)) || {}; } catch (e) {}
      if (moved[d.world.id] === d.world.played) return;
      const pk = await FWorlds.unpack(d.blob);
      await FWorlds.restore(pk, await FWorlds.exists(pk.meta) ? "copy" : "replace", "old address");
      count.worlds++;
      moved[d.world.id] = d.world.played;
      localStorage.setItem(MOVED, JSON.stringify(moved));
    },
    async records(d) {
      const db = await open(d.db);
      try {
        if (!db.objectStoreNames.contains(d.store)) throw new Error("no store " + d.store);
        const tx = db.transaction(d.store, "readwrite"), st = tx.objectStore(d.store), end = done(tx);
        for (const {k, v} of d.recs) {
          const r = st.keyPath === null ? st.add(v, k) : st.add(v);
          /* already here: keep this one */
          r.onerror = e => { if (r.error && r.error.name === "ConstraintError") { e.preventDefault(); e.stopPropagation(); } };
        }
        await end;
      } finally { db.close(); }
    },
    end(d) {
      failed.push(...(d.failed || []));
      finish(failed.length ? "Almost everything moved" : "You're all moved in",
        (count.worlds ? count.worlds + (count.worlds > 1 ? " worlds, your" : " world, your") : "Your") + " settings and your Locker are here now. If you have an account, sign in again.");
    }
  };

  let queue = Promise.resolve();
  addEventListener("message", e => {
    const d = e.data;
    if (e.origin !== OLD || e.source !== window.opener || over || !d || typeof d.type !== "string" || !d.type.startsWith("nexus-move-")) return;
    const type = d.type.slice(11);
    if (!Object.prototype.hasOwnProperty.call(handle, type)) return;
    begun = true;
    queue = queue.then(async () => {
      if (d.text) say(d.text, d.part);
      try { await handle[type](d); }
      catch (err) { console.warn("[nexus move]", type, err); failed.push(d.what || "some settings"); }
      e.source.postMessage({type: "nexus-move-ok", failed}, OLD);
    });
  });
  /* tell the old address this page is listening, until it starts sending */
  let tries = 0;
  (function ping() {
    if (begun || over) return;
    if (tries++ > 120 || window.opener.closed) return finish("The old address didn't answer", "Go back to it and press Move my stuff again.");
    try { window.opener.postMessage({type: "nexus-move-ready"}, OLD); } catch (e) {}
    setTimeout(ping, 250);
  })();
  setInterval(() => { if (begun && !over && window.opener.closed) finish("The move stopped early", "The old Nexus tab was closed. Open it and press Move my stuff again; what's already here stays."); }, 1000);
})();
