/* Eaglercraft Nexus: starts saved games from this device instead of downloading them again (service worker).
   js/games.js downloads a game into the "nexus-games-v1" cache; the game then opens as games/<path>, which only exists
   here: <path> is the game's own path on the same address (featherlauncher/clients/1.8.8-wasm/index.html).
   Nothing else is touched: Nexus's own pages always come from the network. */
const GAMES = "nexus-games-v1";
const ROOT = new URL("games/", self.registration.scope).href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method === "GET" && e.request.url.startsWith(ROOT)) e.respondWith(game(e));
});

async function game(e) {
  const real = new URL("/" + e.request.url.slice(ROOT.length), self.location.origin), key = real.origin + real.pathname;
  let c = null;
  try { c = await caches.open(GAMES); const hit = await c.match(key); if (hit) return hit; } catch (err) {}
  /* not saved (opened in a new tab, or removed since): play it from the network, and save it on the way. Not a page that
     another game opened (Chromium's launcher opens its games): nothing would replace that copy when the game is updated. */
  const res = await fetch(key);
  if (c && res.status === 200 && e.request.mode === "navigate" && !e.request.referrer.startsWith(ROOT)) e.waitUntil(c.put(key, res.clone()).catch(() => {}));
  return new Response(res.body, {status: res.status, statusText: res.statusText, headers: res.headers});
}
