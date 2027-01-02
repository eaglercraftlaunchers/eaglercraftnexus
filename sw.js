/* Eaglercraft Nexus: starts saved games from this device instead of downloading them again (service worker), and adds
   js/ingame.js to each game's page, which tells Nexus what server or world the player is in, js/lobby-save.js, which saves
   the server's lobby for Home, and js/modgame.js when the game starts with a mod (?nxMod=).
   js/games.js downloads a game into the "nexus-games-v1" cache; the game then opens as games/<path>, which only exists
   here: <path> is the game's own path on the same address (featherlauncher/clients/1.8.8-wasm/index.html).
   Nothing else is touched: Nexus's own pages always come from the network. */
const GAMES = "nexus-games-v1";
const ROOT = new URL("games/", self.registration.scope).href;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method === "GET" && e.request.url.startsWith(ROOT)) e.respondWith(e.request.mode === "navigate" ? game(e).then(res => watched(res, new URL(e.request.url).searchParams.has("nxMod"))) : game(e));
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

/* the game's page with js/ingame.js at the start of its <head>. Only the first piece of the page is looked at; if there's
   no <head> in it, the page is left as it is. */
const script = f => `<script src="${new URL(f, self.registration.scope).pathname}?v=10"></script>`;
const HEAD = new TextEncoder().encode(script("js/ingame.js") + script("js/lobby-save.js")), HEAD_MOD = new TextEncoder().encode(script("js/ingame.js") + script("js/lobby-save.js") + script("js/modgame.js"));
function watched(res, mod) {
  if (!res.ok || !res.body || !/html/i.test(res.headers.get("content-type") || "")) return res;
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  let first = true;
  return new Response(res.body.pipeThrough(new TransformStream({transform(chunk, out) {
    if (!first) return out.enqueue(chunk);
    first = false;
    const m = /<head(\s[^>]*)?>/i.exec(new TextDecoder("latin1").decode(chunk.subarray(0, 4096)));
    if (!m) return out.enqueue(chunk);
    const at = m.index + m[0].length;
    out.enqueue(chunk.slice(0, at)); out.enqueue(mod ? HEAD_MOD : HEAD); out.enqueue(chunk.subarray(at));
  }})), {status: res.status, statusText: res.statusText, headers});
}
