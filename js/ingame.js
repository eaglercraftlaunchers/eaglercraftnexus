/* ============================================================
   EAGLERCRAFT NEXUS: runs inside the game's page, before the game (sw.js adds it to every game it opens).
   It tells Nexus where the player is, for their friends (js/activity.js), by watching the connections the game makes.
   Every Eaglercraft build uses the same ones:
   - A server: a WebSocket whose first message is binary and starts with 1. Server list pings start with the text
     "Accept:", so they don't count.
   - A singleplayer world: the game starts its own server in a Worker, with the message {ch: "~!IPC", dat: 0 + the
     world's name}, and stops it with 1.
   - A world opened to LAN: a WebSocket to a relay that starts with 0, 1. The relay answers with the join code, and the
     world is open for as long as that connection is.
   - Someone else's shared world: a WebSocket to a relay that starts with 0, 2 and the code; the game itself then runs
     over WebRTC.
   Nothing is read after those first messages (on a server, js/lobby-save.js also reads the lobby's blocks), and nothing the
   game sends or gets is changed, with one exception: a player who pressed Join on a friend's world (?nxWorld=) gets that world added to their Multiplayer list.
   ============================================================ */
(function () {
  if (window.__nxInGame) return;
  window.__nxInGame = true;
  /* the game's own address. A game stored in parts opens as a blob: page, which is told here where it came from */
  const page = window.__nxPage || {path: location.pathname, search: location.search};

  /* ---------- games stored in parts ---------- */
  /* Their page puts the parts together and opens the result as a blob: page, which sw.js can't add anything to. So this
     script, and js/lobby-save.js, are put in front of it here. */
  const make = URL.createObjectURL;
  URL.createObjectURL = function (b) {
    if (b instanceof Blob && /^text\/html/i.test(b.type) && document.getElementById("st") && document.getElementById("bar")) {
      const own = [...document.querySelectorAll("script[src]")].map(x => x.src).filter(u => /\/js\/(ingame|lobby-save)\.js/.test(u));
      b = new Blob(["<!DOCTYPE html><script>window.__nxPage=" + JSON.stringify(page).replace(/</g, "\\u003c") + "</script>", ...own.map(u => `<script src="${u}"></script>`), b], {type: b.type});
    }
    return make.call(URL, b);
  };

  /* ---------- a saved game that won't open ---------- */
  /* Big games are stored in parts, and their page puts the parts together (featherlauncher/scripts/split-big-client*.py).
     When a part saved on this device is damaged, that page says "Couldn't download the game files", and would on every
     launch, because the same copy is used again. So the parts are downloaded again, once, and the game restarts. */
  addEventListener("DOMContentLoaded", () => {
    const st = document.getElementById("st"), bar = document.getElementById("bar");
    if (!st || !bar || !window.caches || !/^\/games\//.test(location.pathname)) return;
    new MutationObserver((_, o) => {
      if (!st.classList.contains("err")) return;
      o.disconnect();
      if (!/: \d{3}\)/.test(st.textContent)) repair(st, bar);   /* the site answered with an error: the saved copy isn't the problem */
    }).observe(st, {attributes: true, attributeFilter: ["class"]});
  });
  async function repair(st, bar) {
    const path = location.pathname.slice("/games".length), mark = "nexus.repaired:" + path;
    const fail = s => { st.className = "err"; st.textContent = s; };
    const space = "Your device may be low on storage space. Free up some space, restart your browser and try again.";
    let c, files;
    try {
      c = await caches.open("nexus-games-v1");
      const dir = location.origin + path.replace(/[^/]*$/, "");
      files = (await c.keys()).map(r => r.url).filter(u => u.startsWith(dir) && u !== location.origin + path);
    } catch (e) { return; }
    if (!files.length) return;   /* nothing saved: the page's own message is right */
    try {
      if (Date.now() - (+sessionStorage.getItem(mark) || 0) < 600000) return fail("The game files were downloaded again, but your browser still couldn't unpack them. " + space);
    } catch (e) { return; }      /* can't remember that it tried, so it could go round forever */
    st.className = ""; bar.style.width = "0";
    let n = 0;
    try {
      for (const [i, u] of files.entries()) {
        const r = await fetch(u, {cache: "reload"});
        if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
        const m = /^(?:W\/)?"[0-9a-f]+-([0-9a-f]+)"$/i.exec(r.headers.get("X-Game-ETag") || r.headers.get("ETag") || ""), want = m ? parseInt(m[1], 16) : 0;
        let got = 0;
        const body = r.body.pipeThrough(new TransformStream({
          transform(chunk, out) {
            got += chunk.byteLength; n += chunk.byteLength;
            st.textContent = `The saved copy of this game was damaged. Downloading it again… ${Math.round(n / 1048576)} MB`;
            bar.style.width = (i + (want ? Math.min(1, got / want) : .5)) / files.length * 100 + "%";
            out.enqueue(chunk);
          },
          flush() { if (want && got !== want) throw new Error("the download ended early"); }
        }));
        const h = new Headers();
        for (const k of ["Content-Type", "ETag", "X-Game-ETag", "Last-Modified"]) if (r.headers.get(k)) h.set(k, r.headers.get(k));
        await c.put(u, new Response(body, {headers: h}));
      }
      sessionStorage.setItem(mark, Date.now());
    } catch (e) {
      console.warn("[nexus] repair", e);
      return fail(e && e.name === "QuotaExceededError" ? "The game couldn't be saved on this device. " + space
        : "The saved copy of this game is damaged and couldn't be downloaded again (" + (e && e.message) + "). Check your connection and press Reload.");
    }
    location.reload();
  }

  let bc; try { bc = new BroadcastChannel("nexus-game"); } catch (e) { return; }
  const key = Math.random().toString(36).slice(2), params = new URLSearchParams(page.search);
  const bytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null;
  const text = u => { try { return new TextDecoder().decode(u); } catch (e) { return ""; } };
  const str8 = (u, i) => u.length > i ? text(u.subarray(i + 1, i + 1 + u[i])) : "";   /* one byte of length, then the text */

  /* ---------- where the player is ---------- */
  let server = null, world = null, shared = null, guest = null, last = "";
  function where() {
    if (server) return {at: "server", addr: server.addr};
    if (guest) return {at: "guest"};
    if (shared) return Object.assign({at: "world", world: world && world.name || shared.name}, shared.hidden ? {} : {relay: shared.relay, code: shared.code});
    if (world) return {at: "world", world: world.name};
    return {at: "menu"};
  }
  function tell(force) {
    const w = where(), s = JSON.stringify(w);
    if (s === last && !force) return;
    last = s; bc.postMessage(Object.assign({key, path: page.path}, w));
  }
  bc.onmessage = e => { if (e.data && e.data.ask) tell(true); };
  addEventListener("pagehide", () => bc.postMessage({key, at: "gone"}));
  addEventListener("pageshow", () => tell(true));

  /* ---------- ?joinServer= for the builds that don't read it themselves ---------- */
  const join = params.get("joinServer") || "";
  if (/^wss?:\/\//i.test(join)) {
    let opts;
    try {
      Object.defineProperty(window, "eaglercraftXOpts", {configurable: true, enumerable: true, get: () => opts,
        set(v) { opts = v; if (v && typeof v === "object" && !v.joinServer) try { v.joinServer = join; } catch (e) {} }});
    } catch (e) {}
  }

  /* ---------- a friend's world ---------- */
  let friend = null;
  try { const w = JSON.parse(params.get("nxWorld") || "null"); if (w && w.code && w.relay) friend = {code: String(w.code), relay: String(w.relay), name: String(w.name || "Friend's world")}; } catch (e) {}
  const base = u => { try { const x = new URL(u); return x.host + x.pathname.replace(/\/+$/, ""); } catch (e) { return ""; } };
  /* the relay's list of worlds: 7, how many, then each one's name and code */
  function withFriend(u) {
    const enc = s => { const b = new TextEncoder().encode(s.replace(/[^ -~]/g, "?")).slice(0, 60); return [b.length, ...b]; };
    return new Uint8Array([7, u[1] + 1, ...enc(friend.name), ...enc(friend.code), ...u.subarray(2)]).buffer;
  }

  /* ---------- WebSocket ---------- */
  function watch(ws, addr) {
    let first = true;
    const send = ws.send;
    ws.send = function (d) {
      if (first) { first = false; ws.send = send; try { began(ws, addr, bytes(d)); } catch (e) {} }
      return send.call(ws, d);
    };
  }
  function began(ws, addr, u) {
    if (!u || !u.length) return;
    const over = fn => ws.addEventListener("close", fn);
    if (u[0] === 1) {
      /* signing in takes a few messages back and forth. In the game when more than that arrives, so a server that turns the
         player away doesn't count */
      const me = {addr}, since = Date.now(); let n = 0;
      const lobby = window.NXLobby; if (lobby) lobby.watch(ws, addr);
      const got = () => { if (++n < 9 || Date.now() - since < 2000) return; ws.removeEventListener("message", got); server = me; tell(); };
      ws.addEventListener("message", got);
      over(() => { if (server === me) { server = null; tell(); } });
    } else if (u[0] === 0 && u[1] === 1) {
      /* the world's name, ";", and 1 when the player made it hidden */
      const m = /^(.*?)(?:;(\d))?$/s.exec(str8(u, 3)), me = {name: m[1], hidden: m[2] === "1", relay: addr.split("?")[0], code: ""};
      const got = e => { const r = bytes(e.data); if (!r || r[0] !== 0) return; ws.removeEventListener("message", got); me.code = str8(r, 3); if (me.code) { shared = me; tell(); } };
      ws.addEventListener("message", got);
      over(() => { if (shared === me) { shared = null; tell(); } });
    } else if (u[0] === 0 && u[1] === 2) {
      ws.addEventListener("message", e => { const r = bytes(e.data); if (r && r[0] === 4) pending = true; });
    } else if (u[0] === 0 && u[1] === 4 && friend && base(addr) === base(friend.relay)) {
      const add = e => { const r = bytes(e.data); if (e.nx || !r || r[0] !== 7) return; e.stopImmediatePropagation();
        const m = new MessageEvent("message", {data: withFriend(r)}); m.nx = true; ws.dispatchEvent(m); };
      ws.__nxAdd = add;
    }
  }
  const WS = window.WebSocket;
  window.WebSocket = new Proxy(WS, {construct(T, args, target) {
    const ws = Reflect.construct(T, args, target === window.WebSocket ? T : target);
    /* added before the game's own listeners, so the list can be changed before the game sees it */
    ws.addEventListener("message", e => { if (ws.__nxAdd) ws.__nxAdd(e); });
    try { watch(ws, String(args[0])); } catch (e) {}
    return ws;
  }});

  /* ---------- WebRTC: in someone else's shared world for as long as the connection lasts ---------- */
  let pending = false;
  const RTC = window.RTCPeerConnection;
  if (RTC) window.RTCPeerConnection = new Proxy(RTC, {construct(T, args, target) {
    const pc = Reflect.construct(T, args, target === window.RTCPeerConnection ? T : target), close = pc.close;
    const end = () => { if (guest === pc) { guest = null; tell(); } };
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "connected" && pending) { pending = false; guest = pc; tell(); }
      if (pc.connectionState === "failed" || pc.connectionState === "closed") end();
    });
    pc.close = function () { end(); return close.call(pc); };
    return pc;
  }});

  /* ---------- the singleplayer server ---------- */
  const W = window.Worker;
  if (W) window.Worker = new Proxy(W, {construct(T, args, target) {
    const w = Reflect.construct(T, args, target === window.Worker ? T : target), post = w.postMessage, stop = w.terminate;
    w.postMessage = function (d) {
      try {
        if (d && d.ch === "~!IPC") {
          const u = bytes(d.dat);
          if (u && u[0] === 0) { const n = text(u.subarray(3, 3 + (u[1] << 8 | u[2])));
            world = {name: n === "eaglercraft" || n === "." ? "" : n, w}; tell();   /* what 1.12.2 and 1.20.6 call every world */
          }
          else if (u && u[0] === 1 && u.length < 4 && world) { world = null; tell(); }
        }
      } catch (e) {}
      return post.apply(w, arguments);
    };
    w.terminate = function () { if (world && world.w === w) { world = null; tell(); } return stop.call(w); };
    return w;
  }});
  tell();

  /* ---------- a picture of the world, for Home ----------
     Taken while the player is looking around in it (the mouse is locked, so no menu is open), now and then. Beside the crosshair,
     so neither that nor the hotbar or the hand is in it. */
  let pics; try { pics = new BroadcastChannel("nexus-worldpic"); } catch (e) { return; }
  const touch = matchMedia("(pointer: coarse)").matches;
  let calm = 0, took = 0, of = null;
  setInterval(() => {
    if (!world || world !== of) { of = world; calm = took = 0; if (world) of.since = Date.now(); return; }
    calm = !document.hidden && (document.pointerLockElement || touch && Date.now() - world.since > 45000) ? calm + 1 : 0;
    if (calm > 1 && Date.now() - took > 120000) requestAnimationFrame(() => snap(world));   /* set from here, it runs after the game has drawn the frame */
  }, 3000);
  function snap(w) {
    try {
      const c = [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0]; if (!c || c.height < 100) return;
      const side = Math.min(c.height * .6, c.width * .48), out = document.createElement("canvas"), N = out.width = out.height = 240, g = out.getContext("2d", {willReadFrequently: true});
      g.imageSmoothingQuality = "high"; g.drawImage(c, c.width * .49 - side, c.height * .22, side, side, 0, 0, N, N);
      const d = g.getImageData(0, 0, N, N).data; let lo = 765, hi = 0;
      for (let i = 0; i < d.length; i += 404) { const v = d[i + 3] < 200 ? 0 : d[i] + d[i + 1] + d[i + 2]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo < 60) return;   /* nothing drawn there, or only a dark screen */
      took = Date.now(); pics.postMessage({path: page.path, world: w.name, pic: out.toDataURL("image/jpeg", .82)});
    } catch (e) { took = Date.now(); }
  }
})();
