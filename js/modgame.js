/* ============================================================
   EAGLERCRAFT NEXUS: starts a game with a data pack (js/mods.js, the Data Packs tab of a version's settings).
   sw.js adds this to the game's page when its address has ?nxMod=<pack>, before the game. It also runs in the game's
   workers, where some versions keep the singleplayer world and a copy of the game's data.

   There are two ways in, depending on the version (packs in js/versions.js). The saved game itself is never changed.

   1. 1.13 to 1.21.11 (packs.folder): the pack goes into the world's own datapacks folder. Worlds are files in IndexedDB,
      and putIn() adds the pack to them just before the game's worker opens the world. The folder, and whether it has to be a
      zip or loose files, differ for each port.
   2. 26.x: these ignore a world's folder, but Minecraft's own data (recipes, loot, world generation...) comes from one EPK
      file, the one with data/minecraft in it, so merge() puts the pack in that file on its way to the game. It gets there by
      fetch or XMLHttpRequest, from a file next to the page (26.4.1) or one inside it (26.2 to 26.4).
   Games stored in parts unpack a page and open it as a blob:, so this is added to that page too.

   Two more things:
   - Scripts (.mcfunction): the 26.x games have none of their own, and crash opening a world when there are any: they wait
     for a callback that they have only just queued. FIX turns that queue off while scripts load, by adding a few
     instructions to the start of the function that does it (i32.const 0, global.set; in 26.4.1 it's a field: struct.set).
   - Worlds played with a pack are kept in storage of their own, so a pack can't break the player's other worlds.
   ============================================================ */
(function () {
  const inPage = typeof window !== "undefined";
  const key = inPage ? new URLSearchParams(location.search).get("nxMod") || new URLSearchParams(location.hash.slice(1)).get("nxMod") : self.__nxMod;
  if (!key || self.__nxModOn) return;
  self.__nxModOn = true;
  /* 1.18.2 JS only finds its own code when the page's address has no # */
  if (inPage && location.protocol === "blob:") history.replaceState(null, "", location.href.replace(/#.*/, ""));
  const MINE = inPage ? document.currentScript.src : self.__nxMine, CACHE = "nexus-mods-v1";
  const text = b => new TextDecoder().decode(b), bytes = s => new TextEncoder().encode(s);

  /* ---------- the pack, as js/mods.js saved it: {files: [[path, size]], block: [filters], scripts}, then the files ---------- */
  const load = async () => {
    const hit = await (await caches.open(CACHE)).match(new URL(MINE).origin + "/nexus-mod/" + key);
    if (!hit) throw new Error("This data pack's files were cleared. Start it from Nexus again.");
    const b = await hit.arrayBuffer(), n = new DataView(b).getUint32(0), head = JSON.parse(text(new Uint8Array(b, 4, n)));
    let p = 4 + n;
    head.files = new Map(head.files.map(([path, size]) => { const d = new Uint8Array(b, p, size); p += size; return [path, d]; }));
    return head;
  };
  let got = null;
  let ready = null;
  const pack = () => got || (got = load().then(p => ready = p));

  /* ---------- EPK: "EAGPKG$$", version and name (each after its length in 1 byte), a comment (2 bytes), the date (8),
     the number of entries (4) and the compression ("0" none, "G" gzip, "Z" zlib). Then, compressed or not, for each file
     ">FILE", name length (1 byte), name, size (4, counting the next two), CRC-32 (4), data, ":" ---------- */
  const CRC = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; });
  const crc32 = d => { let c = -1; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const starts = (d, s, p = 0) => { for (let i = 0; i < s.length; i++) if (d[p + i] !== s.charCodeAt(i)) return false; return true; };
  const view = d => new DataView(d.buffer, d.byteOffset, d.byteLength);
  const DONE = "nexus-data-pack";  /* an entry that says the pack is already in */
  function header(d) {
    let p = 8; p += 1 + d[p]; p += 1 + d[p]; p += 2 + view(d).getUint16(p) + 8;
    return {count: p, how: String.fromCharCode(d[p + 4]), from: p + 5};
  }
  /* null: not the file with Minecraft's data */
  function merge(d, {files, block}) {
    const v = view(d), h0 = header(d), old = new Map();
    if (h0.how !== "0") throw new Error("This version's files have changed, so Nexus can't add data packs to it.");
    let start = h0.from; while (start < h0.from + 4096 && !starts(d, ">FILE", start)) start++;
    let end = start, found = false;
    while (starts(d, ">FILE", end)) {
      const n = d[end + 5], at = end + 6 + n, size = v.getUint32(at), name = text(d.subarray(end + 6, at));
      if (name === DONE) return null;
      if (!found && name.startsWith("data/minecraft/")) found = true;
      old.set(name, {from: end, to: at + 4 + size, data: d.subarray(at + 8, at + 3 + size)});
      end = at + 4 + size;
    }
    if (!found) return null;

    const cut = new Set(), add = [];
    const rules = (block || []).map(r => [new RegExp("^(?:" + (r.namespace || ".*") + ")$"), new RegExp("^(?:" + (r.path || ".*") + ")$")]);
    if (rules.length) for (const [name, e] of old) {
      const m = /^data\/([^/]+)\/(.+)$/.exec(name);
      if (m && !m[2].startsWith("datapacks/") && rules.some(([ns, path]) => ns.test(m[1]) && path.test(m[2]))) cut.add(e);
    }
    for (const [path, mine] of [...files, [DONE, bytes(key)]]) {
      const name = bytes(path), was = old.get(path); let data = mine;
      if (name.length > 255) { console.warn("[nexus mod] name too long:", path); continue; }
      if (was) {
        /* tags add to the game's own list unless they say replace */
        if (/^data\/[^/]+\/tags\/.+\.json$/.test(path) && !cut.has(was)) try {
          const a = JSON.parse(text(was.data)), b = JSON.parse(text(mine));
          if (!b.replace) data = bytes(JSON.stringify({values: [...a.values, ...b.values]}));
        } catch (e) { console.warn("[nexus mod]", path, e); }
        cut.add(was);
      }
      const h = new Uint8Array(14 + name.length), hv = new DataView(h.buffer);
      h.set(bytes(">FILE")); h[5] = name.length; h.set(name, 6);
      hv.setUint32(6 + name.length, data.length + 5); hv.setUint32(10 + name.length, crc32(data));
      add.push(h, data, bytes(":"));
    }
    const parts = []; let p = 0;
    for (const e of [...cut].sort((a, b) => a.from - b.from)) { parts.push(d.subarray(p, e.from)); p = e.to; }
    parts.push(d.subarray(p, end), ...add, d.subarray(end));
    const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0)); p = 0;
    for (const x of parts) { out.set(x, p); p += x.length; }
    view(out).setUint32(h0.count, v.getUint32(h0.count) + add.length / 3 - cut.size);
    return out;
  }
  /* any file: the EPK with Minecraft's data comes back with the pack in it, anything else as it was */
  async function change(buf) {
    let d = new Uint8Array(buf);
    if (starts(d, "EAG$WASM")) { await pack(); return buf; }  /* needed by the time it's unpacked, see __eaglercraftXLoaderContext */
    if (!starts(d, "EAGPKG$$")) return buf;
    const h = header(d);
    if (view(d).getUint32(h.count) < 1000) return buf;  /* sounds and languages: not worth unpacking */
    if (h.how !== "0") {
      const body = new Uint8Array(await new Response(new Blob([d.subarray(h.from, -8)]).stream().pipeThrough(new DecompressionStream(h.how === "G" ? "gzip" : "deflate"))).arrayBuffer());
      const all = new Uint8Array(h.from + body.length + 8);  /* the last 8 bytes, ":::YEE:>", are never compressed */
      all.set(d.subarray(0, h.from)); all[h.from - 1] = 48; all.set(body, h.from); all.set(d.subarray(-8), h.from + body.length); d = all;
    }
    const p = await pack(); if (p.folder) return buf;
    const out = merge(d, p);
    return out ? out.buffer : buf;
  }

  /* ---------- the fix for scripts, by the size of server-worker.wasm ----------
     code, fn: where the code section's and the function's sizes are written; at: where the function's instructions start */
  const FIX = {
    42096225: {code: 4410493, fn: 15552587, at: 15552643, add: "410024b1dc01", near: "7f0163fc9f0101701053210d200d"},  /* 26.2 */
    43170129: {code: 4531806, fn: 34220872, at: 34220928, add: "410024b3df01", near: "7f0163bea50101701059210d200d105a"},  /* 26.3 */
    46885237: {code: 4857570, fn: 36105637, at: 36105693, add: "41002480ef01", near: "7f016387ad0101701054210d200d1055"},  /* 26.4 */
    50022745: {code: 5742393, fn: 30035590, at: 30035624, add: "02402384a201d5004100fb059bce01040b", near: "63f6aa01017f0170104d2206104e047f"}   /* 26.4.1 */
  };
  const hex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
  const size = (d, p) => { let n = 0, s = 0, b; do { b = d[p++]; n += (b & 127) * 2 ** s; s += 7; } while (b & 128); return [n, p]; };
  const leb = n => { const o = []; do { o.push(n > 127 ? n & 127 | 128 : n); n >>>= 7; } while (n); return Uint8Array.from(o); };
  function fixScripts(buf) {
    const d = new Uint8Array(buf), f = FIX[d.length];
    if (!f || hex(f.near).some((x, i) => d[f.at - 8 + i] !== x)) return null;
    const add = hex(f.add), [cs, cEnd] = size(d, f.code), [fs, fEnd] = size(d, f.fn);
    const fn = leb(fs + add.length), code = leb(cs + add.length + fn.length - (fEnd - f.fn));
    return new Blob([d.subarray(0, f.code), code, d.subarray(cEnd, f.fn), fn, d.subarray(fEnd, f.at), add, d.subarray(f.at)]).arrayBuffer();
  }

  /* ---------- files the game gets ---------- */
  const tell = msg => { console.warn("[nexus mod]", msg); const nexus = parent !== window ? parent : opener; if (inPage && nexus) nexus.postMessage({nexusMod: key, problem: msg}, new URL(MINE).origin); };
  const blobs = new Map(), makeURL = URL.createObjectURL;
  URL.createObjectURL = b => { const u = makeURL.call(URL, b); if (b instanceof Blob) blobs.set(u, b); return u; };
  const dropURL = URL.revokeObjectURL;
  URL.revokeObjectURL = u => { blobs.delete(u); return dropURL.call(URL, u); };
  const isGame = url => /^eagler-inline-payload:\/\/assets\.epk/.test(url) || /^(?!eagler-inline).*(assets|data)\.epk(\?|#|$)/.test(url)
    || url.startsWith("blob:") && blobs.has(url) && blobs.get(url).size > 1e6 && !/wasm|script|image/.test(blobs.get(url).type)
    || /^data:[^,]{0,80};base64,(RUFHUEtHJC|RUFHJFdBU0)/.test(url.slice(0, 120));
  let fixedSize = 0;
  const wrap = theirs => function (input, init) {
    /* asked for right away: some games drop a blob: address as soon as they've called fetch */
    const url = typeof input === "string" ? input : input && input.url || String(input), res = theirs.call(self, input, init);
    const swap = async (type, fn) => { const r = await res; return r.ok ? new Response(await fn(await r.arrayBuffer()), {status: 200, headers: {"Content-Type": type}}) : r; };
    if (isGame(url)) return swap("application/octet-stream", async b => {
      try { return await change(b); } catch (e) { tell(e.message); throw e; }
    });
    if (/(^|\/)server-worker\.wasm(\.gz\.bin)?(\?|$)/.test(url)) return swap("application/wasm", async b => {
      if (!(await pack()).scripts) return b;
      const gz = starts(new Uint8Array(b), "\x1f\x8b") && ((d, how) => new Response(new Blob([d]).stream().pipeThrough(how)).arrayBuffer());
      const raw = gz ? await gz(b, new DecompressionStream("gzip")) : b;
      if (raw.byteLength === fixedSize) return b;  /* been here already: 26.4.1 puts its own fetch around this one */
      let out = await fixScripts(raw);
      if (out) fixedSize = out.byteLength;
      if (out && gz) out = await gz(out, new CompressionStream("gzip"));
      if (!out) tell("This version of the game can't run this data pack's scripts, so its world may not open.");
      return out || b;
    });
    return res;
  };
  let now = wrap(self.fetch);
  Object.defineProperty(self, "fetch", {configurable: true, enumerable: true, get: () => now, set(f) { now = wrap(f); }});
  /* 26.4.1 uses XMLHttpRequest: its "load" waits until the pack is in */
  self.XMLHttpRequest = class extends XMLHttpRequest {
    #game = false; #done = false;
    constructor() {
      super();
      this.addEventListener("load", async e => {
        if (this.#done || !this.#game || !(this.response instanceof ArrayBuffer)) return;
        e.stopImmediatePropagation(); this.#done = true;
        let out = this.response;
        try { out = await change(out); } catch (err) { tell(err.message); }
        Object.defineProperty(this, "response", {configurable: true, value: out});
        this.dispatchEvent(new ProgressEvent("load", {lengthComputable: true, loaded: out.byteLength, total: out.byteLength}));
      });
    }
    open(how, url, ...v) { this.#game = isGame(String(url)); return super.open(how, url, ...v); }
  };

  /* ---------- where worlds are kept: one database for each pack ----------
     Most versions name it after worldsDB (set below). 1.15.2 has a fixed name, so it's changed here, in the workers too. */
  const worlds = "worlds_mod_" + key.split("~")[0].replace(/[^\w-]/g, "");
  const open = indexedDB.open, list = indexedDB.databases, fixed = /(_1_1[28]_2|_1\.19\.4)_$/;
  IDBFactory.prototype.open = function (name, ...v) {
    return open.call(this, fixed.test(name) ? name + worlds : inPage ? name : String(name).replace(/_resourcePacks$/, "_" + worlds), ...v);
  };
  /* 1.18.2's workers look through the list of databases for the name they know */
  if (list) IDBFactory.prototype.databases = async function () {
    const all = await list.call(this), mine = d => d.name.endsWith(worlds) && fixed.test(d.name.slice(0, -worlds.length));
    return all.filter(d => !fixed.test(d.name)).map(d => mine(d) ? {name: d.name.slice(0, -worlds.length), version: d.version} : d);
  };
  if (!inPage) return;

  /* the EPW's loader */
  let context;
  Object.defineProperty(window, "__eaglercraftXLoaderContext", {configurable: true, enumerable: true, get: () => context, set(c) {
    context = c;
    if (!c || !c.getEPKFiles) return;
    if (!ready || ready.folder) return;
    const list = c.getEPKFiles();
    try {
      for (const f of list) if (starts(f.data, "EAGPKG$$")) f.data = merge(f.data, ready) || f.data;
    } catch (e) { tell(e.message); throw e; }
  }});

  /* ---------- a world's own datapacks folder ----------
     Worlds are files in IndexedDB: {path: "worlds/New World/level.dat", data}. The pack goes in as a zip just before the
     game's worker opens the world; the game turns on any pack it finds there that it doesn't know yet. */
  async function zip(files, stored) {
    const parts = [], list = []; let at = 0;
    /* all at once: one by one takes minutes for a big pack, because the game is drawing in between */
    const packed = stored ? files.map(([, d]) => d) : await Promise.all(files.map(async ([, d]) =>
      new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer())));
    for (const [i, [path, d]] of files.entries()) {
      const small = packed[i];
      const name = bytes(path), h = new Uint8Array(30 + name.length), c = new Uint8Array(46 + name.length), hv = view(h), cv = view(c);
      hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 10, true); hv.setUint16(6, 0x800, true); hv.setUint16(8, stored ? 0 : 8, true); hv.setUint16(12, 33, true);
      hv.setUint32(14, crc32(d), true); hv.setUint32(18, small.length, true); hv.setUint32(22, d.length, true); hv.setUint16(26, name.length, true); h.set(name, 30);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 10, true); c.set(h.subarray(4, 28), 6); cv.setUint32(42, at, true); c.set(name, 46);
      parts.push(h, small); list.push(c); at += h.length + small.length;
    }
    const size = list.reduce((n, c) => n + c.length, 0), e = new Uint8Array(22), ev = view(e);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, list.length, true); ev.setUint16(10, list.length, true); ev.setUint32(12, size, true); ev.setUint32(16, at, true);
    return new Blob([...parts, ...list, e]).arrayBuffer();
  }
  async function putIn(world) {
    const p = await pack(); if (!p.folder) return;
    const all = [["pack.mcmeta", bytes(JSON.stringify(p.meta))], ...p.files], put = [];
    for (const f of [p.folder].flat()) {
      const at = f.replace("*", () => world);
      if (at.endsWith(".zip")) put.push([at, await (p.zip = p.zip || zip(all, p.stored))]); else for (const [path, d] of all) put.push([at + "/" + path, d.slice().buffer]);
    }
    if (p.list) put.push([p.list, bytes(JSON.stringify({dataPacks: [{folder: "nexus", name: "nexus", timestamp: 0, namespaces: [...new Set([...p.files.keys()].map(f => f.split("/")[1]))], files: all.map(([path]) => path)}]})).buffer]);
    /* 1.16.5 leaves out the first pack that has files under a name, taking it for Minecraft's own, so a pack with nothing in it goes first */
    if (p.first) for (const path of ["pack.mcmeta", ...new Set([...p.files.keys()].map(f => f.split("/").slice(0, 2).join("/") + "/nexus.txt"))])
      put.push([p.first.replace("*", () => world) + "/" + path, path === "pack.mcmeta" ? all[0][1].slice().buffer : new ArrayBuffer(1)]);
    for (const name of p.db || ["_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_8_8_"]) {
      const db = await new Promise((yes, no) => { const q = open.call(indexedDB, name + worlds, 1); q.onupgradeneeded = () => q.result.createObjectStore("filesystem", {keyPath: ["path"]}); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
      await new Promise((yes, no) => {
        const t = db.transaction("filesystem", "readwrite"); t.oncomplete = yes; t.onerror = t.onabort = () => no(t.error);
        for (const [path, data] of put) { const o = t.objectStore("filesystem"); o.keyPath ? o.put({path, data}) : o.put({path, data}, path); }
      });
      db.close();
    }
  }
  /* the message that opens a world: {ch: "~!IPC", dat: 0, (newer versions: "run" or "."), the world's name...}, or the name is in the worker's settings */
  const raw = m => new Uint8Array(m.dat.buffer || m.dat, m.dat.byteOffset || 0, m.dat.byteLength), packet = (m, n) => m && m.ch === "~!IPC" && m.dat && raw(m)[0] === n;
  const str = (u, p) => text(u.subarray(p + 2, p + 2 + (u[p] << 8 | u[p + 1])));
  function opens(m) {
    if (packet(m, 0)) { const u = raw(m), a = str(u, 1); return a === "." || a === "run" ? str(u, 3 + a.length) : a; }
    const said = m && m.ch === "ctl118" ? raw(m) : m && m.cmd && Array.isArray(m.args) ? m.args.join("\n") : m;  /* 1.17.1 and both builds of 1.18.2 */
    const start = /^start\n([^\n]+)/.exec(typeof said === "string" ? said : said && said.byteLength < 9999 ? text(said) : "");
    if (start) return start[1];
    const begin = m && (m.list || [m]).find(x => x && x.kind === "start" && x.level);
    if (begin) return begin.level;
    return m && m.eaglercraftXOpts && m.eaglercraftXOpts.spWorldName || "";
  }

  /* 1.21.11 is told which packs a new world has, and doesn't look for others: [1, "vanilla"] becomes [2, "vanilla", "file/nexus"] */
  function addPack(m) {
    const u = raw(m), one = "\0\0\0\x01\0\x07vanilla";
    let p = u.length - one.length; while (p > 0 && !starts(u, one, p)) p--;
    if (p <= 0) throw new Error("This version's files have changed, so Nexus can't add data packs to it.");
    const more = bytes("\0\x0afile/nexus"), to = p + one.length, d = new Uint8Array(u.length + more.length);
    d.set(u.subarray(0, to)); d.set(more, to); d.set(u.subarray(to), to + more.length); d[p + 3] = 2;
    return Object.assign({}, m, {dat: m.dat.buffer ? d : d.buffer});
  }

  /* the same in the workers */
  window.Worker = new Proxy(window.Worker, {construct(T, [url, opt], target) {
    const first = `self.__nxMod=${JSON.stringify(key)};self.__nxMine=${JSON.stringify(MINE)};importScripts(self.__nxMine);\n`, b = blobs.get(String(url)), full = new URL(url, document.baseURI).href;
    const made = opt && opt.type === "module" ? null : b ? new Blob([first, b], {type: "text/javascript"})
      : /^(blob|data):/.test(full) ? null : new Blob([first, `importScripts(${JSON.stringify(full)});`], {type: "text/javascript"});
    const w = Reflect.construct(T, [made ? makeURL.call(URL, made) : url, opt], target === window.Worker ? T : target);
    const post = w.postMessage, wait = [];  /* messages held back, in order, while the pack is put in */
    const send = async () => {
      while (wait.length) {
        const a = wait[0], world = opens(a[0]);
        try {
          if (world) await putIn(world); else if (packet(a[0], 2) && (await pack()).list) { await putIn(""); a[0] = addPack(a[0]); }
        } catch (e) { tell("Couldn't add the data pack to this world. " + (e && e.message || "")); }
        post.apply(w, a); wait.shift();
      }
    };
    w.postMessage = function (...a) {
      if (wait.length) wait.push(a); else if (opens(a[0]) || packet(a[0], 2)) { wait.push(a); send(); } else post.apply(w, a);
    };
    return w;
  }});

  /* a game stored in parts: the page it unpacks */
  const toBlob = Response.prototype.blob;
  Response.prototype.blob = async function () {
    const b = await toBlob.call(this), m = /<head(\s[^>]*)?>/i.exec(new TextDecoder("latin1").decode(await b.slice(0, 4096).arrayBuffer()));
    if (!m || b.size < 1e6) return b;
    const at = m.index + m[0].length;
    return new Blob([b.slice(0, at), `<script src="${MINE}"></script>`, b.slice(at)], {type: b.type});
  };

  /* worlds of their own, one set for each pack */
  let opts;
  Object.defineProperty(window, "eaglercraftXOpts", {configurable: true, enumerable: true, get: () => opts,
    set(o) { opts = o; if (o && typeof o === "object") o.worldsDB = worlds; }});
})();
