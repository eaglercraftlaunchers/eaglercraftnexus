/* ============================================================
   EAGLERCRAFT NEXUS: runs inside the game's page, after js/ingame.js (sw.js adds both).
   Saves the blocks around the place where a server puts the player when they join, so Home can show that lobby in 3D
   behind their skin (js/lobby.js), and counts the time played on each server, so Home knows which one is played most.
   It only reads what the server sends, changes nothing, and stops reading as soon as the lobby is saved. All of it stays
   on this device: the lobbies in the "nexus-lobbies-v1" cache, the times in "nexus.servertime".
   Every Minecraft version sends blocks in its own way: PLAY says how, by the number of the version's protocol. A version
   that isn't in it only has its time counted.

   The saved file is gzip: a line of JSON ({v: 2, p: the protocol, w, h, at: the player's place in it, yaw, sky: false in the
   Nether and the End, time of day, light: false when there's no light in it, addr}), then w*h*w blocks as two bytes each (y
   first, then z, then x; up to 1.12 a block is id << 4 | data, and from 1.13 its number in data/blocks/<p>.json), then, with
   light, w*h*w bytes (from blocks << 4 | from the sky).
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
      left: () => u.length - i,
      take(n) { if (n < 0 || i + n > u.length) throw new Error("short"); i += n; return u.subarray(i - n, i); }
    };
  }
  const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

  /* packet numbers: [login, respawn, position, chunk, time, changed block, changed blocks] and, from 1.20.2, [a new setup begins, setup ends].
     1.9 to 1.12 are the only ones besides 1.8 where changed blocks are read: a chunk nearly always comes after the change */
  const PLAY = {47: [1, 7, 8, 0x21, 3, 0x23, 0x22], 110: [0x23, 0x33, 0x2e, 0x20, 0x44, 0xb, 0x10], 210: [0x23, 0x33, 0x2e, 0x20, 0x44, 0xb, 0x10], 316: [0x23, 0x33, 0x2e, 0x20, 0x44, 0xb, 0x10],
    340: [0x23, 0x35, 0x2f, 0x20, 0x47, 0xb, 0x10], 404: [0x25, 0x38, 0x32, 0x22, 0x4a], 498: [0x25, 0x3a, 0x35, 0x21, 0x4e], 578: [0x26, 0x3b, 0x36, 0x22, 0x4f], 736: [0x25, 0x3a, 0x35, 0x21, 0x4e],
    754: [0x24, 0x39, 0x34, 0x20, 0x4e], 756: [0x26, 0x3d, 0x38, 0x22, 0x58], 758: [0x26, 0x3d, 0x38, 0x22, 0x59], 762: [0x28, 0x41, 0x3c, 0x24, 0x5e], 764: [0x29, 0x43, 0x3e, 0x25, 0x60, , , 0x65, 2],
    766: [0x2b, 0x47, 0x40, 0x27, 0x64, , , 0x69, 3], 774: [0x30, 0x50, 0x46, 0x2c, 0x6f, , , 0x74, 3], 775: [0x31, 0x52, 0x48, 0x2d, 0x71, , , 0x76, 3], 777: [0x32, 0x54, 0x49, 0x2e, 0x73, , , 0x78, 3],
    778: [0x33, 0x55, 0x4a, 0x2f, 0x74, , , 0x79, 3]};
  PLAY[776] = PLAY[775]; PLAY[779] = PLAY[778]; /* 26.2 and 26.4.1 */

  function watch(ws, addr) {
    clock(ws, addr);
    if (!window.caches || !window.CompressionStream || !keyOf(addr)) return;
    let P = 0, N = null, play = false, setup = false, chunks = new Map(), changes = [], sky = true, time, me = null, timer = 0, busy = false;
    const since = Date.now();
    const stop = () => { clearTimeout(timer); ws.removeEventListener("message", got); chunks = changes = null; };
    const fresh = () => { clearTimeout(timer); chunks.clear(); changes = []; me = null; };
    const soon = () => { clearTimeout(timer); if (me && !busy) timer = setTimeout(() => { busy = true; done().catch(e => { console.warn("[nexus] lobby", e); if (chunks) stop(); }).then(() => { busy = false; }); }, Date.now() - me.t > 8000 ? 0 : 2000); };
    function got(e) {
      if (Date.now() - since > GIVE_UP) return stop();
      const u = bytes(e.data); if (!u || !u.length) return;
      try { read(u); } catch (err) { console.warn("[nexus] lobby", err); stop(); }
    }
    function read(u) {
      if (!play) {
        /* the server picks a version (2: its own, then the game's), and 9 ends signing in */
        if (u[0] === 2) { P = u[1] === 0 && u.length > 4 ? u[3] << 8 | u[4] : 47; N = PLAY[P]; if (!N) stop(); }
        else if (u[0] === 9 && N) { play = true; setup = !!N[8]; }
        else if (u[0] === 255) stop();
        return;
      }
      const id = u[0];
      if (setup) { if (id === N[8] && u.length === 1) setup = false; return; }
      const what = P === 47 && id === 0x26 ? 9 : N.indexOf(id); if (what < 0 || what === 8) return;
      const r = reader(u); r.varint();
      if (what === 7) { setup = true; fresh(); }
      else if (what === 0 || what === 1) {
        fresh();
        if (P > 578) { /* the world's name is the last one in there */
          const t = new TextDecoder("latin1").decode(u), at = t.lastIndexOf("minecraft:"); sky = at < 0 || !/^minecraft:(the_nether|the_end)/.test(t.slice(at));
        } else { if (!what) { r.i32(); r.u8(); } sky = (P === 47 && !what ? r.u8() : r.i32()) === 0; }
      }
      else if (what === 2) {
        if (P >= 768) r.varint();
        const p = {x: r.f64(), y: r.f64(), z: r.f64()}; if (P >= 768) { r.f64(); r.f64(); r.f64(); }
        p.yaw = r.f32(); r.f32(); const f = (P >= 768 ? r.i32() : r.u8()) & 7;
        if (f || me && Math.hypot(p.x - me.x, p.z - me.z) < 32) { if (!f && me) Object.assign(me, p); return; }
        me = Object.assign(p, {t: Date.now()}); soon();
      }
      else if (what === 3) { const x = r.i32(), z = r.i32(), k = x + "," + z; if (!me || Math.hypot(x * 16 + 8 - me.x, z * 16 + 8 - me.z) < 112) { keep(k, u, r); soon(); } }
      else if (what === 4) { if (u.length > 16) { r.i64(); time = r.i64(); } }
      else if (what === 5) { const p = r.pos(); changes.push([p.x, p.y, p.z, r.varint()]); }
      else if (what === 6) { const x = r.i32() * 16, z = r.i32() * 16; for (let n = r.varint(); n > 0; n--) { const a = r.u16(); changes.push([x + (a >> 12), a & 255, z + (a >> 8 & 15), r.varint()]); } }
      else return bulk(u, r);
    }
    /* chunks are only kept as they came, and taken apart when the lobby is saved */
    function keep(k, u, r) {
      if (P > 754) { chunks.set(k, {u, at: 9}); return; }
      const whole = r.u8(); if (P === 736) r.u8();
      const mask = P === 47 ? r.u16() : r.varint();
      if (whole && !mask) chunks.delete(k); else if (whole) chunks.set(k, {u, mask, sky}); else if (chunks.has(k)) { const c = chunks.get(k); chunks.set(k, {u, mask, sky, part: true, under: c}); }
    }
    /* 1.8 also sends several chunks at once */
    function bulk(u, r) {
      const light = !!r.u8(), n = r.varint(), list = [];
      for (let i = 0; i < n; i++) list.push([r.i32(), r.i32(), r.u16()]);
      for (const [x, z, mask] of list) chunks.set(x + "," + z, {u, mask, sky: light, data: r.take(bits(mask) * (light ? 12288 : 10240) + 256)});
      soon();
    }
    async function done() {
      /* the lobby around the player, out of the chunks. In small steps, so the game doesn't stop for it */
      const x0 = Math.floor(me.x) - MID, y0 = Math.floor(me.y) - DOWN, z0 = Math.floor(me.z) - MID, lit = P === 47;
      const ids = new Uint16Array(W * W * H), light = lit ? new Uint8Array(W * W * H) : null, was = {me, chunks, changes, sky, time}; let solid = 0;
      const head = {v: 2, p: P, w: W, h: H, at: [me.x - x0, me.y - y0, me.z - z0], yaw: me.yaw, sky, time, light: lit, addr};
      const put = (cx, cz, sy, get, l, s) => { /* one section: 16 x 16 x 16 blocks */
        for (let by = Math.max(0, y0 - sy); by < 16 && sy + by < y0 + H; by++) for (let bz = Math.max(0, z0 - cz); bz < 16 && cz + bz < z0 + W; bz++) for (let bx = Math.max(0, x0 - cx); bx < 16 && cx + bx < x0 + W; bx++) {
          const i = by << 8 | bz << 4 | bx, o = ((sy + by - y0) * W + cz + bz - z0) * W + cx + bx - x0, id = get(i);
          ids[o] = id; if (id) solid++;
          if (l) { const sh = (i & 1) << 2; light[o] = (l[i >> 1] >> sh & 15) << 4 | (s ? s[i >> 1] >> sh & 15 : 0); }
        }
      };
      if (light && sky) light.fill(15); /* where nothing was sent there's only air */
      let n = 0;
      for (const [k, c] of was.chunks) {
        const [cx, cz] = k.split(",").map(v => v * 16);
        if (cx + 15 < x0 || cz + 15 < z0 || cx >= x0 + W || cz >= z0 + W) continue;
        for (const q of layers(c)) sections(q, (sy, get, l, s) => { if (sy + 15 >= y0 && sy < y0 + H) put(cx, cz, sy, get, l, s); });
        if (!(++n % 4)) { await new Promise(ok => setTimeout(ok, 8)); if (me !== was.me) { busy = false; soon(); return; } } /* sent somewhere else meanwhile */
      }
      for (const [x, y, z, id] of was.changes) if (x >= x0 && y >= y0 && z >= z0 && x < x0 + W && y < y0 + H && z < z0 + W) ids[((y - y0) * W + z - z0) * W + x - x0] = id;
      if (solid < ENOUGH) { me = null; return; } /* the next place the server sends the player to */
      stop();
      await save(keyOf(addr), new Blob([JSON.stringify(head) + "\n", ids].concat(light || [])));
    }
    const layers = c => { const all = []; for (; c; c = c.under) all.unshift(c); return all; };
    /* goes through a chunk's sections: each(its lowest y, i -> block, its light) */
    function sections(c, each) {
      if (P === 47) {
        let d = c.data; if (!d) { const r = reader(c.u); r.varint(); r.i32(); r.i32(); r.u8(); r.u16(); d = r.take(r.varint()); }
        const n = bits(c.mask);
        for (let y = 0, s = 0; y < 16; y++) if (c.mask >> y & 1) {
          const b = d.subarray(s * 8192, s * 8192 + 8192), l = n * 8192 + s * 2048, k = n * 10240 + s * 2048;
          each(y * 16, i => b[i * 2] | b[i * 2 + 1] << 8, d.subarray(l, l + 2048), c.sky ? d.subarray(k, k + 2048) : null); s++;
        }
        return;
      }
      const r = reader(c.u); r.varint(); r.i32(); r.i32(); let mask = -1, whole = 1;
      if (P < 755) { whole = r.u8(); if (P === 736) r.u8(); mask = r.varint(); }
      else if (P < 757) { mask = 0; for (let n = r.varint(), i = 0; i < n; i++) { r.i32(); const lo = r.i32(); if (!i) mask = lo; } }
      if (P >= 770) for (let n = r.varint(); n > 0; n--) { r.varint(); r.take(r.varint() * 8); }
      else if (P >= 477) nbt(r, P < 764);
      if (P >= 573 && P < 751) { if (whole) r.take(4096); }
      else if (P >= 751 && P < 757 && whole) for (let n = r.varint(); n > 0; n--) r.varint();
      const d = reader(r.take(r.varint()));
      if (P < 757) { for (let y = 0; y < 16; y++) if (mask >>> y & 1) { if (P >= 477) d.u16(); const get = container(d, 4096, 8, 4); if (P < 477) { d.take(2048); if (c.sky) d.take(2048); } each(y * 16, get); } return; }
      /* from 1.18 every section is there, from the bottom of the world up: 24 of them in the Overworld, where that's 64 below zero */
      const all = []; while (d.left() > 3) { d.u16(); if (P >= 775) d.u16(); all.push(container(d, 4096, 8, 4)); if (P < 778) container(d, 64, 3, 1); else container(d, 4096, 8, 1); }
      all.forEach((get, i) => each((all.length > 16 ? i - 4 : i) * 16, get));
    }
    /* numbers packed into 64 bit pieces, with a list of the values used (most: up to this many bits has one) */
    function container(d, count, most, least) {
      let n = d.u8(), list = null;
      if (!n && P >= 757) { const v = d.varint(); if (P < 770) d.take(d.varint() * 8); return () => v; }
      if (n <= most) { if (n < least) n = least; list = Array.from({length: d.varint()}, d.varint); } else if (P < 393) d.varint();
      const tight = P < 735, per = Math.floor(64 / n), b = d.take((P < 770 ? d.varint() : Math.ceil(count / per)) * 8), v = new DataView(b.buffer, b.byteOffset, b.byteLength), m = (1 << n) - 1;
      return i => {
        const at = tight ? i * n : 0, w = (tight ? at >> 6 : Math.floor(i / per)) * 8, o = tight ? at & 63 : i % per * n;
        let x = o < 32 ? v.getUint32(w + 4) >>> o | (o && v.getUint32(w) << 32 - o) : v.getUint32(w) >>> o - 32;
        if (o + n > 64) x |= v.getUint32(w + 12) << 64 - o;
        x &= m; return list ? list[x] : x;
      };
    }
    /* goes past a piece of Minecraft's own data format */
    function nbt(r, named) {
      const str = () => r.take(r.u16());
      const skip = t => {
        if (t === 1) r.u8(); else if (t === 2) r.u16(); else if (t === 3 || t === 5) r.i32(); else if (t === 4 || t === 6) r.take(8);
        else if (t === 7) r.take(r.i32()); else if (t === 8) str(); else if (t === 11) r.take(r.i32() * 4); else if (t === 12) r.take(r.i32() * 8);
        else if (t === 9) { const k = r.u8(); for (let n = r.i32(); n > 0; n--) skip(k); }
        else if (t === 10) for (let k; (k = r.u8());) { str(); skip(k); }
      };
      const t = r.u8(); if (t) { if (named) str(); skip(t); }
    }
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
