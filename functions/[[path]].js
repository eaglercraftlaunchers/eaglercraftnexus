/* Eaglercraft Nexus on Cloudflare Pages: the game files.
   A game only picks up the Locker's username and skin when it's on the same address as Nexus, and Cloudflare won't store
   files over 25 MB. So the games stay on GitHub Pages, and this passes them through under Nexus's own address:
     /featherlauncher-versions1/26.4-wasm/index.html  ->  eaglercraftlaunchers.github.io/featherlauncher-versions1/26.4-wasm/index.html
   /games/<path> is the same file. sw.js normally answers that one from the saved copy; it only gets here when sw.js isn't running.
   _routes.json limits this to those folders (every call counts towards Cloudflare's free daily limit). Everything else
   is a plain file. A new game repo has to be added both there and in REPOS. */
const OWNER = "eaglercraftlaunchers";
const REPOS = ["featherlauncher", "featherlauncher-versions1", "featherlauncher-versions2", "featherlauncher-versions3", "featherlauncher-versions4", "featherlauncher-clientextras"];
const TYPES = {html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", wasm: "application/wasm", json: "application/json", png: "image/png"};
const ASK = ["range", "if-range", "if-none-match", "if-modified-since", "accept-encoding"];
const KEEP = ["content-type", "content-length", "content-encoding", "content-range", "accept-ranges", "etag", "last-modified", "vary"];

export async function onRequest({request}) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", {status: 405});
  let path = new URL(request.url).pathname.replace(/^\/games\//, "/");
  if (path.endsWith("/")) path += "index.html";
  const [, repo, ...rest] = path.split("/");
  if (!REPOS.includes(repo)) return new Response("Not found", {status: 404});

  const headers = new Headers();
  for (const h of ASK) { const v = request.headers.get(h); if (v) headers.set(h, v); }
  const opt = {method: request.method, headers, cf: {cacheEverything: true, cacheTtlByStatus: {"200-299": 3600, "400-599": 0}}};
  let r = await fetch(`https://${OWNER}.github.io${path}`, opt).catch(() => null), raw = false;
  /* GitHub Pages is down, or hasn't published the file yet: straight from the repo */
  if (!r || r.status >= 500 || r.status === 404) {
    const r2 = await fetch(`https://raw.githubusercontent.com/${OWNER}/${repo}/main/${rest.join("/")}`, opt).catch(() => null);
    if (r2 && (r2.ok || r2.status === 304 || !r)) { r = r2; raw = true; }
  }
  if (!r) return new Response("The game files can't be reached right now. Try again in a minute.", {status: 502});

  const out = new Headers();
  for (const h of KEEP) { const v = r.headers.get(h); if (v) out.set(h, v); }
  /* Cloudflare drops the ETag of a page it compresses itself, so js/games.js reads this copy of it to notice updated games */
  if (!raw && r.headers.get("etag")) out.set("x-game-etag", r.headers.get("etag"));
  if (raw) {
    out.set("content-type", TYPES[path.split(".").pop().toLowerCase()] || "application/octet-stream");
    out.delete("etag");  /* another kind of tag than GitHub Pages', so js/games.js would think the game changed */
  }
  out.set("cache-control", "public, max-age=600");
  return new Response(r.body, {status: r.status, statusText: r.statusText, headers: out});
}
