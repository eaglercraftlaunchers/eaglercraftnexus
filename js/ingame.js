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
   Nothing is read after those first messages, and nothing the game sends or gets is changed, with one exception:
   a player who pressed Join on a friend's world (?nxWorld=) gets that world added to their Multiplayer list.
   ============================================================ */
(function () {
  if (window.__nxInGame) return;
  window.__nxInGame = true;
  let bc; try { bc = new BroadcastChannel("nexus-game"); } catch (e) { return; }
  const key = Math.random().toString(36).slice(2), params = new URLSearchParams(location.search);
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
    last = s; bc.postMessage(Object.assign({key, path: location.pathname}, w));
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
            world = {name: n === "eaglercraft" ? "" : n, w}; tell();   /* what 1.12.2 calls every world */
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
})();
