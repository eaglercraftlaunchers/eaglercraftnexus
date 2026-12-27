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

  async function saved(url) {
    try { return await ready() && !!(await (await caches.open(CACHE)).match(url)); } catch (e) { return false; }
  }
  /* the address that opens the saved copy */
  const local = url => new URL("games" + new URL(url).pathname, location.href).href;

  async function remove(url) { await (await caches.open(CACHE)).delete(url); note(url, null); }
  /* makes room: the games played longest ago go first (only the download, never worlds) */
  async function trim(url, size) {
    const c = await caches.open(CACHE), all = info();
    const old = (await c.keys()).map(r => r.url).filter(u => u !== url).sort((a, b) => ((all[a] || {}).at || 0) - ((all[b] || {}).at || 0));
    while (old.length) {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {};
      if (old.length < KEEP && !(est.quota && est.quota - est.usage < size * 1.5)) break;
      await remove(old.shift());
    }
  }

  /* downloads and saves a game. progress(bytes so far). Throws AbortError if cancelled; false if it couldn't be saved. */
  async function fetchInto(url, size, signal, progress) {
    await trim(url, size || 0).catch(() => {});
    const r = await fetch(url, {signal});
    if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
    let got = 0;
    const count = new TransformStream({transform(chunk, ctl) { got += chunk.byteLength; progress(got); ctl.enqueue(chunk); }});
    const h = new Headers();
    for (const k of ["Content-Type", "ETag", "X-Game-ETag", "Last-Modified"]) if (r.headers.get(k)) h.set(k, r.headers.get(k));
    await (await caches.open(CACHE)).put(url, new Response(r.body.pipeThrough(count), {headers: h}));
    note(url, {at: Date.now(), stale: false});
  }

  /* GitHub Pages' ETag is "<upload time>-<size>", and the time changes for every file whenever anything on that site is
     updated. So only a different size counts as a new version of the game. */
  /* X-Game-ETag: functions/[[path]].js, on Cloudflare */
  const mark = h => { const tag = h.get("X-Game-ETag") || h.get("ETag") || ""; const m = /^(?:W\/)?"[0-9a-f]+-([0-9a-f]+)"$/i.exec(tag); return m ? m[1] : tag; };
  /* asks the site whether the game changed since it was saved; if so the next launch downloads it again */
  async function check(url) {
    try {
      const hit = await (await caches.open(CACHE)).match(url); if (!hit) return;
      const r = await fetch(url, {method: "HEAD", cache: "no-cache"}), a = mark(hit.headers), b = mark(r.headers);
      if (r.ok && b && a !== b) note(url, {stale: true});
    } catch (e) {}
  }

  async function clear() { if (window.caches) await caches.delete(CACHE); try { localStorage.removeItem(INFO); } catch (e) {} }

  window.NGames = {ready, saved, local, fetchInto, check, clear, played: url => note(url, {at: Date.now()}), stale: url => !!(info()[url] || {}).stale};
})();
