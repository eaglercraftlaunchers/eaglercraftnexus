/* ============================================================
   EAGLERCRAFT NEXUS: runs inside the game's page, after js/ingame.js (sw.js adds both).
   Saves the blocks around the place where a server puts the player when they join, so Home can show that lobby in 3D
   behind their skin (js/lobby.js), and counts the time played on each server, so Home knows which one is played most.
   It only reads what the server sends, changes nothing, and stops reading as soon as the lobby is saved. All of it stays
   on this device: the lobbies in the "nexus-lobbies-v1" cache, the times in "nexus.servertime".
   Works with every build that plays like 1.8 (protocol 47). On other versions only the time is counted.

   The saved file is gzip: a line of JSON ({v, w, h, at: the player's place in it, yaw, sky: false in the Nether and the End, time of day, addr}), then w*h*w blocks as two bytes
   each (id << 4 | data, y first, then z, then x) and w*h*w light bytes (from blocks << 4 | from the sky).
   ============================================================ */
(function () {
  const CACHE = "nexus-lobbies-v1", TIME = "nexus.servertime", KEEP = 6;
  const W = 129, H = 96, DOWN = 32, MID = W >> 1; /* how much is saved: 64 blocks each way, 32 down and 63 up */
  const ENOUGH = 1500, GIVE_UP = 300000;          /* less blocks than this is a waiting room for signing in, not a lobby */
  const bytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null;
  const keyOf = a => { try { const u = new URL(a); return u.host + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; } };

  /* ---------- how long on each server ---------- */
  const times = () => { try { return JSON.parse(localStorage.getItem(TIME)) || {}; } catch (e) { return {}; } };
  function clock(ws, addr) {
    const key = keyOf(addr); if (!key) return;
    let from = Date.now();
    const add = () => {
      const now = Date.now(), ms = Math.min(now - from, 300000); from = now; /* more than that: the device was asleep */
      const t = times(); t[key] = {ms: ((t[key] && t[key].ms) || 0) + ms, at: now, addr};
      const keep = Object.entries(t).sort((a, b) => b[1].ms - a[1].ms).slice(0, 40);
      try { localStorage.setItem(TIME, JSON.stringify(Object.fromEntries(keep))); } catch (e) {}
    };
    const t = setInterval(add, 30000);
    ws.addEventListener("close", () => { clearInterval(t); add(); });
    addEventListener("pagehide", () => { if (ws.readyState === 1) add(); });
  }

  /* ---------- reading what the server sends ---------- */
  function reader(u) {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength); let i = 0;
    return {
      varint() { let n = 0, s = 0, b; do { b = u[i++]; if (b === undefined || s > 28) throw new Error("varint"); n |= (b & 127) << s; s += 7; } while (b & 128); return n; },
      u8: () => v.getUint8(i++), u16: () => (i += 2, v.getUint16(i - 2)), i32: () => (i += 4, v.getInt32(i - 4)),
      i64: () => (i += 8, Number(v.getBigInt64(i - 8))), f32: () => (i += 4, v.getFloat32(i - 4)), f64: () => (i += 8, v.getFloat64(i - 8)),
      pos() { const a = v.getInt32(i), b = v.getInt32(i + 4); i += 8; return {x: a >> 6, y: (a & 63) << 6 | b >>> 26, z: b << 6 >> 6}; },
      take(n) { if (i + n > u.length) throw new Error("short"); i += n; return u.subarray(i - n, i); }
    };
  }
  const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

  function watch(ws, addr) {
    clock(ws, addr);
    if (!window.caches || !window.CompressionStream || !keyOf(addr)) return;
    let play = false, ok = false, chunks = new Map(), changes = [], sky = true, time, me = null, timer = 0;
    const since = Date.now();
    const stop = () => { clearTimeout(timer); ws.removeEventListener("message", got); chunks = changes = null; };
    const put = (x, z, mask, data, whole) => {
      const k = x + "," + z;
      if (whole && !mask) { chunks.delete(k); return; }
      if (!whole && !chunks.has(k)) return;
      const c = whole ? {y: new Array(16).fill(null)} : chunks.get(k), n = bits(mask);
      for (let y = 0, s = 0; y < 16; y++) if (mask >> y & 1) {
        const light = n * 8192 + s * 2048;
        c.y[y] = {b: data.subarray(s * 8192, s * 8192 + 8192), l: data.subarray(light, light + 2048), s: sky ? data.subarray(n * 10240 + s * 2048, n * 10240 + s * 2048 + 2048) : null};
        s++;
      }
      chunks.set(k, c);
    };
    const soon = () => { clearTimeout(timer); if (me) timer = setTimeout(done, Date.now() - me.t > 8000 ? 0 : 2000); };
    function got(e) {
      if (Date.now() - since > GIVE_UP) return stop();
      const u = bytes(e.data); if (!u || !u.length) return;
      try { read(u); } catch (err) { stop(); }
    }
    function read(u) {
      if (!play) {
        /* the server picks a version (2: its own, then the game's, 47 is 1.8), and 9 ends signing in */
        if (u[0] === 2) { if (u[1] === 0 && u.length > 4 && (u[3] << 8 | u[4]) !== 47) return stop(); ok = true; }
        else if (u[0] === 9 && ok) play = true;
        else if (u[0] === 255) stop();
        return;
      }
      const id = u[0];
      if (id !== 1 && id !== 3 && id !== 7 && id !== 8 && (id < 0x21 || id > 0x23) && id !== 0x26) return;
      const r = reader(u); r.varint();
      if (id === 3) { r.i64(); time = r.i64(); }
      else if (id === 1) { r.i32(); r.u8(); sky = r.u8() === 0; chunks.clear(); changes = []; me = null; }
      else if (id === 7) { sky = r.i32() === 0; chunks.clear(); changes = []; me = null; }
      else if (id === 8) {
        const p = {x: r.f64(), y: r.f64(), z: r.f64(), yaw: r.f32(), pitch: r.f32()}, f = r.u8();
        if (f & 7 || me && Math.hypot(p.x - me.x, p.z - me.z) < 32) { if (!(f & 7) && me) Object.assign(me, p); return; }
        me = Object.assign(p, {t: Date.now()}); soon();
      }
      else if (id === 0x21) { const x = r.i32(), z = r.i32(), whole = r.u8(), m = r.u16(), n = r.varint(); put(x, z, m, r.take(n), !!whole); soon(); }
      else if (id === 0x26) {
        sky = !!r.u8(); const n = r.varint(), list = [];
        for (let i = 0; i < n; i++) list.push([r.i32(), r.i32(), r.u16()]);
        for (const [x, z, m] of list) put(x, z, m, r.take(bits(m) * (sky ? 12288 : 10240) + 256), true);
        soon();
      }
      else if (id === 0x23) { const p = r.pos(); changes.push([p.x, p.y, p.z, r.varint()]); }
      else if (id === 0x22) { const x = r.i32() * 16, z = r.i32() * 16; for (let n = r.varint(); n > 0; n--) { const a = r.u16(); changes.push([x + (a >> 12), a & 255, z + (a >> 8 & 15), r.varint()]); } }
    }
    function done() {
      /* the lobby around the player, out of the chunks */
      const x0 = Math.floor(me.x) - MID, y0 = Math.floor(me.y) - DOWN, z0 = Math.floor(me.z) - MID;
      const ids = new Uint16Array(W * W * H), light = new Uint8Array(W * W * H); let solid = 0;
      for (const [k, c] of chunks) {
        const [cx, cz] = k.split(",").map(n => n * 16);
        if (cx + 15 < x0 || cz + 15 < z0 || cx >= x0 + W || cz >= z0 + W) continue;
        for (let y = 0; y < H; y++) {
          const wy = y + y0, s = wy >= 0 && wy < 256 && c.y[wy >> 4]; if (!s) { if (sky) fill(light, cx, cz, x0, z0, y); continue; }
          for (let bz = Math.max(0, z0 - cz); bz < 16 && cz + bz < z0 + W; bz++) for (let bx = Math.max(0, x0 - cx); bx < 16 && cx + bx < x0 + W; bx++) {
            const i = (wy & 15) << 8 | bz << 4 | bx, o = (y * W + cz + bz - z0) * W + cx + bx - x0, id = s.b[i * 2] | s.b[i * 2 + 1] << 8, sh = (i & 1) << 2;
            ids[o] = id; if (id) solid++;
            light[o] = (s.l[i >> 1] >> sh & 15) << 4 | (s.s ? s.s[i >> 1] >> sh & 15 : 0);
          }
        }
      }
      for (const [x, y, z, id] of changes) if (x >= x0 && y >= y0 && z >= z0 && x < x0 + W && y < y0 + H && z < z0 + W) ids[((y - y0) * W + z - z0) * W + x - x0] = id;
      if (solid < ENOUGH) { me = null; return; } /* the next place the server sends the player to */
      const head = {v: 1, w: W, h: H, at: [me.x - x0, me.y - y0, me.z - z0], yaw: me.yaw, sky, time, addr};
      stop();
      save(keyOf(addr), new Blob([JSON.stringify(head) + "\n", ids, light])).catch(e => console.warn("[nexus] lobby", e));
    }
    /* nothing but air here: full daylight */
    const fill = (light, cx, cz, x0, z0, y) => { for (let bz = 0; bz < 16; bz++) for (let bx = 0; bx < 16; bx++) { const x = cx + bx - x0, z = cz + bz - z0; if (x >= 0 && z >= 0 && x < W && z < W) light[(y * W + z) * W + x] = 15; } };
    ws.addEventListener("message", got);
  }

  const urlOf = key => new URL("/nexus-lobby/" + encodeURIComponent(key), location.origin).href;
  async function save(key, blob) {
    const gz = await new Response(blob.stream().pipeThrough(new CompressionStream("gzip"))).blob();
    const c = await caches.open(CACHE), t = times();
    await c.put(urlOf(key), new Response(gz, {headers: {"Content-Type": "application/octet-stream", "X-Saved": String(Date.now())}}));
    /* only the servers played most, and this one */
    const played = u => { const k = decodeURIComponent(u.split("/nexus-lobby/")[1] || ""); return k === key ? Infinity : (t[k] && t[k].ms) || 0; };
    for (const u of (await c.keys()).map(r => r.url).sort((a, b) => played(b) - played(a)).slice(KEEP)) await c.delete(u);
    try { const b = new BroadcastChannel("nexus-lobby"); b.postMessage({key}); b.close(); } catch (e) {}
  }
  window.NXLobby = {watch};
})();
