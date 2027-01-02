/* ============================================================
   EAGLERCRAFT NEXUS: keeping game files on this device.
   Browsers don't share a page's download with the game's frame, and won't keep files this big when the device is low on
   space, so without this a game was downloaded twice per launch. NGames downloads it once into its own cache and sw.js
   opens it from there, on every later launch too.
   Only used where Nexus and the games share an address (the live sites, not localhost; see js/versions.js), so worlds and settings stay
   where they are. Anywhere else, or if saving fails, the game opens straight from its own address.
   ============================================================ */
(function () {
  const CACHE = "nexus-games-v1", INFO = "nexus.games", KEEP = 8;
  const can = "serviceWorker" in navigator && "caches" in window && window.isSecureContext && typeof TransformStream === "function"
    && new URL(window.NEXUS_GAME_HOST).origin === location.origin;
  if (can) navigator.serviceWorker.register("sw.js").catch(e => console.warn("[nexus] saving games is off", e));

  /* {url: {at: last played, stale: true when the site has a newer copy}} */
  const info = () => { try { return JSON.parse(localStorage.getItem(INFO) || "{}") || {}; } catch (e) { return {}; } };
  const note = (url, patch) => { try { const all = info(); all[url] = patch && Object.assign(all[url] || {}, patch); if (!patch) delete all[url]; localStorage.setItem(INFO, JSON.stringify(all)); } catch (e) {} };

  /* is sw.js running? (the very first visit needs a moment) */
  let up = null;
  const ready = () => !can ? Promise.resolve(false)
    : up || (up = Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(ok => setTimeout(ok, 4000, false))]).then(v => { if (!v) up = null; return v; }));

  /* a game that isn't a single page lists its other files in js/versions.js: {game's address: [their addresses]} */
  const FILES = new Map();
  for (const v of window.ALL_VERSIONS) for (const b of v.builds) if (b.files) FILES.set(b.url, b.files.map(f => new URL(f, b.url).href));
  const filesOf = url => [...(FILES.get(url) || []), url];

  async function saved(url) {
    try {
      if (!await ready()) return false;
      const c = await caches.open(CACHE);
      return (await Promise.all(filesOf(url).map(u => c.match(u)))).every(Boolean);
    } catch (e) { return false; }
  }
  /* the address that opens the saved copy */
  const local = url => new URL("games" + new URL(url).pathname, location.href).href;

  async function remove(url) { const c = await caches.open(CACHE); for (const u of filesOf(url)) await c.delete(u); note(url, null); }
  /* makes room: the games played longest ago go first (only the download, never worlds) */
  async function trim(url, size) {
    const c = await caches.open(CACHE), all = info();
    const owner = new Map([...FILES].flatMap(([game, files]) => files.map(f => [f, game])));
    const old = [...new Set((await c.keys()).map(r => owner.get(r.url) || r.url))].filter(u => u !== url).sort((a, b) => ((all[a] || {}).at || 0) - ((all[b] || {}).at || 0));
    while (old.length) {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {};
      if (old.length < KEEP && !(est.quota && est.quota - est.usage < size * 1.5)) break;
      await remove(old.shift());
    }
  }

  /* downloads one file into the cache. A file that ends early isn't kept (an older copy of it stays): it would break the
     game on every launch. js/ingame.js has the same check. */
  async function keep(c, u, opt, count) {
    const r = await fetch(u, opt);
    if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
    const want = sizeOf(r.headers); let n = 0, short = null;
    const check = new TransformStream({
      transform(chunk, ctl) { n += chunk.byteLength; count(chunk.byteLength); ctl.enqueue(chunk); },
      flush() { if (want && n !== want) throw short = Object.assign(new Error(`${u} ended at ${n} of ${want} bytes`), {short: true}); }
    });
    const h = new Headers();
    for (const k of ["Content-Type", "ETag", "X-Game-ETag", "Last-Modified"]) if (r.headers.get(k)) h.set(k, r.headers.get(k));
    try { await c.put(u, new Response(r.body.pipeThrough(check), {headers: h})); }
    catch (e) { throw short || e; }   /* put() gives an error of its own instead of the one above */
  }

  /* downloads and saves a game. progress(bytes so far). Throws AbortError if cancelled; false if it couldn't be saved. */
  async function fetchInto(url, size, signal, progress) {
    await trim(url, size || 0).catch(() => {});
    const c = await caches.open(CACHE);
    let got = 0;
    for (const u of filesOf(url)) { /* the page itself goes last */
      const before = got;
      try { await keep(c, u, {signal}, n => { got += n; progress(got); }); }
      catch (e) {
        if (signal.aborted || !e.short) throw e;
        /* cut short: once more, and not from the browser's own cache */
        got = before;
        await keep(c, u, {signal, cache: "reload"}, n => { got += n; progress(got); });
      }
    }
    note(url, {at: Date.now(), stale: false});
  }

  /* GitHub Pages' ETag is "<upload time>-<size>", and the time changes for every file whenever anything on that site is
     updated. So only a different size counts as a new version of the game. */
  /* X-Game-ETag: functions/[[path]].js, on Cloudflare */
  const mark = h => { const tag = h.get("X-Game-ETag") || h.get("ETag") || ""; const m = /^(?:W\/)?"[0-9a-f]+-([0-9a-f]+)"$/i.exec(tag); return m ? m[1] : tag; };
  /* the file's size in bytes, from the same tag; 0 when it doesn't say */
  const sizeOf = h => { const m = /^(?:W\/)?"[0-9a-f]+-([0-9a-f]+)"$/i.exec(h.get("X-Game-ETag") || h.get("ETag") || ""); return m ? parseInt(m[1], 16) : 0; };
  /* asks the site whether the game changed since it was saved; if so the next launch downloads it again */
  async function check(url) {
    try {
      const c = await caches.open(CACHE);
      for (const u of filesOf(url)) {
        const hit = await c.match(u); if (!hit) return;
        const r = await fetch(u, {method: "HEAD", cache: "no-cache"}), a = mark(hit.headers), b = mark(r.headers);
        if (r.ok && b && a !== b) { note(url, {stale: true}); return; }
      }
    } catch (e) {}
  }

  async function clear() { if (window.caches) { await caches.delete(CACHE); await NMods.clear(); } try { localStorage.removeItem(INFO); } catch (e) {} }

  window.NGames = {ready, saved, local, fetchInto, check, clear, played: url => note(url, {at: Date.now()}), stale: url => !!(info()[url] || {}).stale};
})();
