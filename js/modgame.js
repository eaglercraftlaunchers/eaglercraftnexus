/* ============================================================
   EAGLERCRAFT NEXUS: starts Eaglercraft 26.3 and 26.4 with a data pack (js/mods.js, the Data Packs tab of a version's settings).
   sw.js adds this to the game's page when its address has ?nxMod=<pack>, before the game. It also runs in the worker
   that plays singleplayer worlds, which has its own copy of the game's data.

   These games ignore packs in a world's folder ("world datapacks are not yet supported in hosted mode"). But all of
   Minecraft's own data (recipes, loot, world generation...) comes from one file, assets.epk, so the pack is merged into
   that file on its way to the game. The saved game itself is never changed.

   Two more things:
   - Scripts (.mcfunction): the game has none of its own, and crashes opening a world when there are any: it waits for
     a callback that it has only just queued. FIX turns that queue off while scripts load, by adding two instructions
     (i32.const 0, global.set) to the start of the function that does it.
   - Worlds played with a pack are kept in storage of their own, so a pack can't break the player's other worlds.
   ============================================================ */
(function () {
  const inPage = typeof window !== "undefined", key = inPage ? new URLSearchParams(location.search).get("nxMod") : self.__nxMod;
  if (!key || self.__nxModOn) return;
  self.__nxModOn = true;
  const MINE = inPage ? document.currentScript.src : "", CACHE = "nexus-mods-v1";
  const text = b => new TextDecoder().decode(b), bytes = s => new TextEncoder().encode(s);

  /* ---------- the pack, as js/mods.js saved it: {files: [[path, size]], block: [filters], scripts}, then the files ---------- */
  const load = async () => {
    const hit = await (await caches.open(CACHE)).match(self.location.origin + "/nexus-mod/" + key);
    if (!hit) throw new Error("This data pack's files were cleared. Start it from Nexus again.");
    const b = await hit.arrayBuffer(), n = new DataView(b).getUint32(0), head = JSON.parse(text(new Uint8Array(b, 4, n)));
    let p = 4 + n;
    head.files = new Map(head.files.map(([path, size]) => { const d = new Uint8Array(b, p, size); p += size; return [path, d]; }));
    return head;
  };
  let got = null;
  const pack = () => got || (got = load());

  /* ---------- assets.epk: a header with the number of entries, then for each file
     ">FILE", name length (1 byte), name, size (4, counting the next two), CRC-32 (4), data, ":" ---------- */
  const CRC = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; });
  const crc32 = d => { let c = -1; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const isFile = (d, p) => d[p] === 62 && d[p + 1] === 70 && d[p + 2] === 73 && d[p + 3] === 76 && d[p + 4] === 69;
  function merge(buf, {files, block}) {
    const d = new Uint8Array(buf), v = new DataView(buf);
    let start = 0; while (start < 4096 && !isFile(d, start)) start++;
    const old = new Map(); let end = start;
    while (isFile(d, end)) {
      const n = d[end + 5], at = end + 6 + n, size = v.getUint32(at);
      old.set(text(d.subarray(end + 6, at)), {from: end, to: at + 4 + size, data: d.subarray(at + 8, at + 3 + size)});
      end = at + 4 + size;
    }
    /* the header counts its own few entries (">HEAD") too */
    let count = -1, extra = 0;
    for (let i = 0; i < start; i++) if (d[i + 1] === 72 && d[i + 2] === 69 && d[i + 3] === 65 && d[i + 4] === 68 && (d[i] === 62 || d[i] === 48)) extra++;
    for (let i = 8; i + 4 < start; i++) if (v.getUint32(i) === old.size + extra) { count = i; break; }
    if (!old.size || count < 0) throw new Error("This version's files have changed, so Nexus can't add data packs to it.");

    const cut = new Set(), add = [];
    const rules = (block || []).map(r => [new RegExp("^(?:" + (r.namespace || ".*") + ")$"), new RegExp("^(?:" + (r.path || ".*") + ")$")]);
    if (rules.length) for (const [name, e] of old) {
      const m = /^data\/([^/]+)\/(.+)$/.exec(name);
      if (m && !m[2].startsWith("datapacks/") && rules.some(([ns, path]) => ns.test(m[1]) && path.test(m[2]))) cut.add(e);
    }
    for (const [path, mine] of files) {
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
    new DataView(out.buffer).setUint32(count, old.size + extra + add.length / 3 - cut.size);
    return out.buffer;
  }

  /* ---------- the fix for scripts, by the size of server-worker.wasm ----------
     code, fn: where the code section's and the function's sizes are written; at: where the function's instructions start */
  const FIX = {
    43170129: {code: 4531806, fn: 34220872, at: 34220928, add: "410024b3df01", near: "7f0163bea50101701059210d200d105a"},  /* 26.3 */
    46885237: {code: 4857570, fn: 36105637, at: 36105693, add: "41002480ef01", near: "7f016387ad0101701054210d200d1055"}   /* 26.4 */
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

  /* ---------- the game replaces fetch with its own, which hands out the files inside its page ---------- */
  const tell = msg => { if (inPage && parent !== window) parent.postMessage({nexusMod: key, problem: msg}, location.origin); };
  const real = self.fetch;
  const wrap = theirs => function (input, init) {
    const url = typeof input === "string" ? input : input && input.url || String(input), res = theirs.call(self, input, init);
    const swap = async (type, fn) => { const r = await res, b = await r.arrayBuffer(); return new Response(await fn(b), {status: 200, headers: {"Content-Type": type}}); };
    if (/^eagler-inline-payload:\/\/assets\.epk/.test(url)) return swap("application/octet-stream", async b => {
      try { return merge(b, await pack()); } catch (e) { tell(e.message); throw e; }
    });
    if (/(^|\/)server-worker\.wasm(\?|$)/.test(url)) return swap("application/wasm", async b => {
      if (!(await pack()).scripts) return b;
      const out = await fixScripts(b);
      if (!out) { tell("This version of the game can't run this data pack's scripts, so its world may not open."); }
      return out || b;
    });
    return res;
  };
  let now = real;
  Object.defineProperty(self, "fetch", {configurable: true, enumerable: true, get: () => now, set(f) { now = wrap(f); }});
  if (!inPage) return;

  /* the same in the worker: its first script is made from a list of strings */
  window.Blob = new Proxy(window.Blob, {construct(T, [parts, opt], target) {
    if (Array.isArray(parts) && typeof parts[0] === "string" && parts[0].includes("originalFetch = self.fetch.bind(self)"))
      parts = [`self.__nxMod=${JSON.stringify(key)};importScripts(${JSON.stringify(MINE)});\n`, ...parts];
    return Reflect.construct(T, parts ? [parts, opt] : [], target === window.Blob ? T : target);
  }});
  /* worlds of their own, one set for each pack */
  const worlds = "worlds_mod_" + key.split("~")[0].replace(/[^\w-]/g, "");
  let opts;
  Object.defineProperty(window, "eaglercraftXOpts", {configurable: true, enumerable: true, get: () => opts,
    set(o) { opts = o; if (o && typeof o === "object") o.worldsDB = worlds; }});
})();
