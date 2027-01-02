/* ============================================================
   EAGLERCRAFT NEXUS: Lua mods, in the Mods tab of a version's settings (versionSettings in js/app.js).
   26.2 to 26.4.1 have a mod loader of their own (the Mods button on their title screen). It keeps mods in the same browser
   storage as the worlds, so this tab reads and writes that directly: what's on here is on in the game, and the other way round.
   Nexus's own mods are the files in lua/. The rest are from Eaglerinth (js/eaglerinth.js), and players can add a .zip or .lua of their own, which never leaves their browser.
   `lua` in js/versions.js says where a version keeps them. db: its storage. folders: how (see below).
     without: zeus/mods/<id>.zip for each, and zeus/mods.json, {format: 1, mods: [{id, enabled}]}, in the order they load
     with:    zeus/mods/<id>/ with the mod's files, and its details and settings in __zeus.json. 26.4.1 only finds a saved
              mod's code when main there is <id>/main.lua: with the main.lua it writes itself, mods say they're on but don't run
   ============================================================ */
(function () {
  const {$, $$, esc, toast, ICON} = window.N;
  const PRE = "_net_lax1dude_eaglercraft_v1_8_internal_PlatformFilesystem_1_8_8_", STORE = "filesystem", DIR = "zeus/mods/", LIST = "zeus/mods.json";
  const MAX = 64 * 1048576;   /* the games' own limit */
  /* version: the one in the file in lua/. Raise both to send a change to players who have the mod on */
  const OURS = [
    ["fps", "FPS Counter", "Shows your frames per second.", "1.0.0", '<path d="M4 17a8 8 0 1 1 16 0M12 17l4-6"/>'],
    ["coords", "Coordinates", "Shows where you are, which way you face and the biome.", "1.0.0", '<path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'],
    ["cps", "CPS Counter", "Shows how many times you click each second, left and right.", "1.0.0", '<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M12 3.5v6M6.5 9.5h11"/>'],
    ["keystrokes", "Keystrokes", "Shows the movement keys and mouse buttons you press.", "1.0.0", '<rect x="9" y="4.5" width="6" height="6" rx="1.5"/><rect x="2.5" y="12.5" width="6" height="6" rx="1.5"/><rect x="9" y="12.5" width="6" height="6" rx="1.5"/><rect x="15.5" y="12.5" width="6" height="6" rx="1.5"/>'],
    ["zoom", "Zoom", "Hold C to zoom in.", "1.0.0", '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M11 8.5v5M8.5 11h5"/>'],
    ["sprint", "Toggle Sprint", "Press R to keep sprinting without holding a key.", "1.0.0", '<path d="m5 6 6 6-6 6M12 6l6 6-6 6"/>']
  ].map(([file, name, text, version, ico]) => ({file, id: "nexus_" + file, name, text, version, ico: `<svg viewBox="0 0 24 24">${ico}</svg>`}));
  /* what a mod can ask for, in the games' own words */
  const ASKS = {commands: "run game commands", network: "use the internet", clipboard: "read and change what you copied", microphone: "use your microphone"};
  const nice = m => Object.assign(new Error(m), {nice: true});
  const str = b => new TextDecoder().decode(b).replace(/^\uFEFF/, ""), bytes = s => new TextEncoder().encode(s);
  const buf = d => d.slice().buffer;
  const obj = b => { try { const o = JSON.parse(str(b)); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };

  /* ---------- the game's storage ---------- */
  const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  /* null: the game hasn't made it yet (and make isn't set) */
  function openDb(v, make) {
    return new Promise((ok, no) => {
      const r = indexedDB.open(PRE + (v.lua || v.live).db, 1); let none = false;
      r.onupgradeneeded = () => { if (make) r.result.createObjectStore(STORE, v.lua && v.lua.folders ? undefined : {keyPath: ["path"]}); else { none = true; r.transaction.abort(); } };
      r.onsuccess = () => ok(r.result);
      r.onerror = e => { if (none) { e.preventDefault(); ok(null); } else no(r.error); };
    });
  }
  /* fn gets {get, put, del, under}, all in one transaction, so a mod is never half saved */
  async function files(v, write, fn) {
    const db = await openDb(v, write);
    if (!db) return fn({get: async () => null, under: async () => []});
    try {
      const t = db.transaction(STORE, write ? "readwrite" : "readonly"), s = t.objectStore(STORE);
      const done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error || new Error("cancelled")); });
      done.catch(() => {});
      const K = p => Array.isArray(s.keyPath) ? [p] : p;
      const io = {
        get: async p => { const x = await wait(s.get(K(p))); return x ? new Uint8Array(x.data) : null; },
        put: (p, d) => wait(s.keyPath ? s.put({path: p, data: buf(d)}) : s.put({path: p, data: buf(d)}, p)),
        del: p => wait(s.delete(K(p))),
        under: async p => (await wait(s.getAllKeys(IDBKeyRange.bound(K(p), K(p + "\uffff"))))).map(k => Array.isArray(k) ? k[0] : k)
      };
      let out; try { out = await fn(io); } catch (e) { try { t.abort(); } catch (x) {} throw e; }
      await done;
      if (write) dispatchEvent(new Event("nexus:mods")); /* the number on Home's Mods button */
      return out;
    } finally { db.close(); }
  }
  /* the games mark each folder with an empty file */
  async function folders(io, path) { const p = path.split("/").slice(0, -1); for (let i = 1; i <= p.length; i++) { const f = p.slice(0, i).join("/") + "/.eaglerfsdir"; if (!await io.get(f)) await io.put(f, new Uint8Array(0)); } }

  /* ---------- a mod's file ---------- */
  const CRC = new Uint32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; });
  const crc32 = d => { let c = -1; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  /* a zip with nothing compressed: [[name, bytes]] */
  function zip(list) {
    const parts = [], dir = []; let at = 0;
    for (const [n, d] of list) {
      const name = bytes(n), h = new Uint8Array(30 + name.length), hv = new DataView(h.buffer), c = new Uint8Array(46 + name.length), cv = new DataView(c.buffer);
      hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x800, true); hv.setUint16(12, 33, true);   /* 1 January 1980 */
      hv.setUint32(14, crc32(d), true); hv.setUint32(18, d.length, true); hv.setUint32(22, d.length, true); hv.setUint16(26, name.length, true); h.set(name, 30);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); c.set(h.subarray(4, 30), 6); cv.setUint32(42, at, true); c.set(name, 46);
      parts.push(h, d); dir.push(c); at += h.length + d.length;
    }
    const size = dir.reduce((n, c) => n + c.length, 0), e = new Uint8Array(22), ev = new DataView(e.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, dir.length, true); ev.setUint16(10, dir.length, true); ev.setUint32(12, size, true); ev.setUint32(16, at, true);
    const out = new Uint8Array(at + size + 22); let p = 0;
    for (const x of [...parts, ...dir, e]) { out.set(x, p); p += x.length; }
    return out;
  }
  const words = x => Array.isArray(x) ? x.map(String) : typeof x === "string" ? x.split(/[\s,]+/).filter(Boolean) : [];
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
  function details(m, fallback) {
    const name = String(m.name || m.id || fallback).slice(0, 80), id = String(m.id || slug(name) || "mod");
    if (!/^[a-z0-9_.-]{1,64}$/.test(id) || /^\.+$/.test(id)) throw nice("This mod's id isn't one the game can use.");
    return Object.assign({}, m, {id, name, version: String(m.version || "1.0.0"), description: String(m.description || ""), main: String(m.main || "main.lua"), permissions: words(m.permissions)});
  }
  /* {meta, files: Map(name -> bytes), zip} */
  async function read(name, data) {
    const base = name.replace(/\.[^.]*$/, "");
    if (/\.lua$/i.test(name)) {
      const m = {}, text = str(data);
      for (const line of text.split(/\r?\n/)) { const x = /^--\s*([a-z]+):\s*(.+?)\s*$/.exec(line); if (x) m[x[1]] = m[x[1]] || x[2]; else if (line.trim() && !line.startsWith("--")) break; }
      const meta = details({id: m.id, name: m.name, version: m.version, author: m.author, description: m.description, permissions: m.permissions}, base);
      const all = [["metadata.json", bytes(JSON.stringify(meta))], ["main.lua", data]];
      return {meta, files: new Map(all), zip: zip(all)};
    }
    if (/\.jar$/i.test(name)) throw nice("That's a Java mod. Only Lua mods work here. For Fabric mods, pick Chromium Live Mods as the version.");
    if (!/\.zip$/i.test(name)) throw nice("Pick a Lua mod: a .zip or .lua file.");
    let all; try { all = await NMods.unzip(buf(data), /./, MAX); } catch (e) { throw nice("Nexus can't open that zip. It may be broken or too big."); }
    const META = /^([^/]+\/)?(metadata|manifest)\.json$/, at = [...all.keys()].filter(n => META.test(n)).sort((a, b) => a.split("/").length - b.split("/").length || b.localeCompare(a))[0];
    if (!at) throw nice("That zip isn't a Lua mod: it has no metadata.json.");
    const top = at.slice(0, at.lastIndexOf("/") + 1), inside = new Map();
    for (const [n, d] of all) if (n.startsWith(top) && !n.split("/").includes("..")) inside.set(n.slice(top.length), d);
    const meta = details(obj(all.get(at)), base);
    if (!inside.has(meta.main)) throw nice(`That mod can't run: its ${meta.main} is missing.`);
    return {meta, files: inside, zip: data};
  }

  /* ---------- the mods in a game ---------- */
  const listOf = async io => { const o = obj(await io.get(LIST) || bytes("{}")); if (!Array.isArray(o.mods)) o.mods = []; return Object.assign({format: 1}, o); };
  /* Map(id -> {id, name, version, text, by, on}) */
  async function installed(v) {
    const out = new Map();
    const add = (m, on) => out.set(m.id, {id: m.id, name: String(m.name || m.id), version: String(m.version || ""), text: String(m.description || ""), by: words(m.authors).join(" ") || String(m.author || ""), on});
    if (v.lua.folders) {
      for (const m of await files(v, false, async io => {
        const all = [];
        for (const k of await io.under(DIR)) if (/^zeus\/mods\/[^/]+\/__zeus\.json$/.test(k)) all.push(Object.assign(obj(await io.get(k)), {id: k.split("/")[2]}));
        return all.sort((a, b) => a.order - b.order);
      })) add(m, m.enabled !== false);
      return out;
    }
    const all = await files(v, false, async io => { const a = []; for (const m of (await listOf(io)).mods) if (m && m.id) { const z = await io.get(DIR + m.id + ".zip"); if (z) a.push([m, z]); } return a; });
    for (const [m, z] of all) { let d = {}; try { d = (await read(m.id + ".zip", z)).meta; } catch (e) { console.warn("[mods]", m.id, e); } add(Object.assign({}, d, {id: m.id}), m.enabled !== false); }
    return out;
  }
  /* how many are on, without opening them */
  const count = v => files(v, false, async io => {
    let n = 0;
    if (v.lua.folders) { for (const k of await io.under(DIR)) if (/^zeus\/mods\/[^/]+\/__zeus\.json$/.test(k) && obj(await io.get(k)).enabled !== false) n++; return n; }
    const has = new Set(await io.under(DIR)); for (const m of (await listOf(io)).mods) if (m && m.id && m.enabled !== false && has.has(DIR + m.id + ".zip")) n++;
    return n;
  });
  const fixMain = (m, id) => { m.main = String(m.main || "main.lua"); if (!m.main.startsWith(id + "/")) m.main = id + "/" + m.main; return m; };
  /* adds it, or puts this copy in place of the one that's there, and turns it on. Its settings in the game stay */
  function install(v, mod) {
    const {id} = mod.meta;
    return files(v, true, async io => {
      if (!v.lua.folders) {
        await folders(io, DIR);
        const l = await listOf(io), was = l.mods.find(m => m && m.id === id);
        if (was) was.enabled = true; else l.mods.push({enabled: true, id});
        await io.put(DIR + id + ".zip", mod.zip);
        await io.put(LIST, bytes(JSON.stringify(l, null, 2)));
        return;
      }
      const top = DIR + id + "/", was = obj(await io.get(top + "__zeus.json") || bytes("{}"));
      let order = was.order;
      if (order == null) { order = 0; for (const k of await io.under(DIR)) if (k.endsWith("/__zeus.json")) order = Math.max(order, (obj(await io.get(k)).order || 0) + 1); }
      for (const k of await io.under(top)) await io.del(k);
      for (const [n, d] of mod.files) if (!/^(metadata|manifest|__zeus)\.json$|\/$/.test(n)) { await folders(io, top + n); await io.put(top + n, d); }
      const m = mod.meta;
      await io.put(top + "__zeus.json", bytes(JSON.stringify(Object.assign(fixMain(Object.assign({}, m), id), {api: m.api || 1, enabled: true, order, status: "Not loaded", storageJson: was.storageJson || "[]", settingsJson: was.settingsJson || "[]"}), null, 2)));
    });
  }
  function turn(v, id, on) {
    return files(v, true, async io => {
      const path = v.lua.folders ? DIR + id + "/__zeus.json" : LIST, o = v.lua.folders ? obj(await io.get(path)) : await listOf(io);
      (v.lua.folders ? o : o.mods.find(m => m && m.id === id) || {}).enabled = on;
      if (v.lua.folders) fixMain(o, id);
      await io.put(path, bytes(JSON.stringify(o, null, 2)));
    });
  }
  /* before 26.4.1 starts (js/game.js): fixMain for mods added inside the game. And each time it saves a mod there it writes the files
     one folder deeper, <id>/<id>/main.lua, so those go back where they belong */
  async function tidy(v) {
    if (!v.lua || !v.lua.folders || away(v)) return;
    try {
      const ids = (await files(v, false, io => io.under(DIR))).map(k => /^zeus\/mods\/([^/]+)\/__zeus\.json$/.exec(k)).filter(Boolean).map(m => m[1]);
      if (ids.length) await files(v, true, async io => {
        for (const id of ids) {
          const top = DIR + id + "/", o = obj(await io.get(top + "__zeus.json")), was = o.main, main = fixMain(o, id).main;
          if (was !== main) await io.put(top + "__zeus.json", bytes(JSON.stringify(o, null, 2)));
          if (!await io.get(top + main)) continue;
          const deep = (await io.under(top + id + "/")).sort((a, b) => a.split("/").length - b.split("/").length);
          for (const k of deep) {
            let n = k.slice(top.length); while (n.startsWith(id + "/")) n = n.slice(id.length + 1);
            if (n && !n.endsWith(".eaglerfsdir")) await io.put(top + n, await io.get(k));   /* the deepest is the newest */
            await io.del(k);
          }
        }
      });
    } catch (e) { console.warn("[mods]", e); }
  }
  function remove(v, id) {
    return files(v, true, async io => {
      if (v.lua.folders) { for (const k of await io.under(DIR + id + "/")) await io.del(k); return; }
      const l = await listOf(io); l.mods = l.mods.filter(m => !m || m.id !== id);
      await io.put(LIST, bytes(JSON.stringify(l, null, 2)));
      await io.del(DIR + id + ".zip"); await io.del("zeus/data/" + id + ".json");
    });
  }
  /* Eaglerinth's mods that were added here: {"<db>/<id>": {eid, by}}. The games don't keep where a mod came from */
  const FROM = "nexus-eaglerinth";
  const from = () => { try { return JSON.parse(localStorage.getItem(FROM)) || {}; } catch (e) { return {}; } };
  const mark = (v, id, m) => { const o = from(), k = v.lua.db + "/" + id; if (m) o[k] = {eid: m.eid, by: m.by}; else delete o[k]; try { localStorage.setItem(FROM, JSON.stringify(o)); } catch (e) {} };
  /* some have no details of their own, or no id, which the games need: so what Nexus read goes in the zip */
  async function theirs(m) {
    const mod = await read(...await NEaglerinth.get(m));
    mod.meta.description = mod.meta.description || m.text;
    const all = [["metadata.json", bytes(JSON.stringify(mod.meta))], ...[...mod.files].filter(([n]) => !/^(metadata|manifest)\.json$|\/$/.test(n))];
    return Object.assign(mod, {files: new Map(all), zip: zip(all), from: m});
  }
  async function ours(m) {
    const r = await fetch(`lua/${m.file}.lua?v=${m.version}`); if (!r.ok) throw new Error("HTTP " + r.status);
    return read(m.file + ".lua", new Uint8Array(await r.arrayBuffer()));
  }

  /* ---------- the tab ---------- */
  const and = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const PLUG = '<svg viewBox="0 0 24 24"><path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5"/></svg>';
  /* the games are on another site (Nexus on localhost), so their storage is out of reach */
  const away = v => new URL(v.builds[0].url).origin !== location.origin;
  const elsewhere = (v, body) => {
    if (away(v)) body.innerHTML = `<div class="mlist"><div class="mempty"><b>Mods can't be added here</b>This copy of Nexus keeps its games on another site, so it can't reach their mods. Use the Mods button inside the game.</div></div>`;
    return away(v);
  };
  /* is a game open that uses the same mods? how: "lua" or "live" */
  const running = (v, how) => { const c = NGame.current(), g = c && window.findVersion(c.id); return !!(g && g[how] && g[how].db === v[how].db); };
  function dropOn(el, take) {
    el.ondragover = e => { if (![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); el.classList.add("drop"); };
    el.ondragleave = e => { if (!el.contains(e.relatedTarget)) el.classList.remove("drop"); };
    el.ondrop = e => { e.preventDefault(); e.stopPropagation(); el.classList.remove("drop"); take(e.dataTransfer.files[0]); };
  }
  const goTo = id => { const s = $("#msVer"); s.value = id; s.dispatchEvent(new Event("change")); };
  async function tab(v, body) {
    const can = window.ALL_VERSIONS.filter(x => x.lua), live = window.ALL_VERSIONS.find(x => x.live);
    if (!v.lua) {
      body.innerHTML = `<div class="mlist"><div class="mempty"><b>${esc(v.short)} can't load mods</b>Mods work in these versions:
        <div class="md-go">${can.map(x => `<button type="button" class="btn" data-ver="${esc(x.id)}" aria-label="Mods for ${esc(x.short)}">${esc(x.short)}</button>`).join("")}<button type="button" class="btn" data-ver="${esc(live.id)}" aria-label="Java mods for ${esc(live.name)}">${esc(live.name)}</button></div></div></div>`;
      $$("[data-ver]", body).forEach(b => b.onclick = () => goTo(b.dataset.ver));
      return;
    }
    if (elsewhere(v, body)) return;
    const same = can.filter(x => x.lua.db === v.lua.db).map(x => x.short);
    body.innerHTML = `<div class="mbar"><label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="Find a mod…" id="lmQ" aria-label="Find a mod" spellcheck="false" autocomplete="off"></label><span class="fill"></span>
        <button type="button" class="btn btn-acc" id="lmPlay">Play ${esc(v.short)}</button></div>
      <p class="mhint" id="lmN" role="status">Loading mods…</p>
      <p class="md-note">Turn mods on, then press Play.${same.length > 1 ? ` ${esc(and(same))} share their mods.` : ""} Change a mod's settings in the game: <b>Mods</b> on the title screen.</p>
      <div class="mlist md-list" id="lmL"></div>`;
    const list = $("#lmL", body), q = $("#lmQ", body), here = () => list.isConnected;
    let have = new Map(), asking = null, busy = false;
    $("#lmPlay", body).onclick = () => { N.closeModal(); NGame.launch(v.id, ""); };
    const fail = e => { console.warn("[mods]", e); toast(e.nice ? e.message : "Couldn't change your mods. Try again."); };
    const said = s => toast(running(v, "lua") ? s + ". Quit the game and start it again to see it" : s);

    const row = (m, ico, on, mine) => `<div class="mrow md lm" data-id="${esc(m.id)}"><span class="ico">${ico}</span>
      <span class="t"><b>${esc(m.name)}</b><small>${esc(m.text || "No description")}</small><small class="md-by">${mine ? `${m.by ? `By <b>${esc(m.by)}</b> · ` : ""}${m.eid ? "From Eaglerinth" : "Added by you"}` : "Made by the <b>Nexus team</b>"}</small></span>
      ${mine ? `<button type="button" class="sq" data-del title="Remove" aria-label="Remove ${esc(m.name)}">${ICON.trash}</button>` : ""}
      <label class="ck">${on ? "On" : "Off"} <input type="checkbox" aria-label="${esc(m.name)}" ${on ? "checked" : ""}></label></div>`;
    const theirRow = (m, i, got) => `<div class="mrow md"><img class="ico" src="${esc(m.icon)}" alt="" loading="lazy" referrerpolicy="no-referrer">
      <span class="t"><b><a href="${esc(m.page)}" target="_blank" rel="noopener" title="Open on Eaglerinth">${esc(m.name)}</a></b><small>${esc(m.text || "No description")}</small><small class="md-by">By <b>${esc(m.by || "unknown")}</b> · ${m.installs.toLocaleString("en")} installs</small></span>
      <button type="button" class="btn md-play" data-er="${i}">${got ? "Added" : "Add mod"}</button></div>`;
    const where = id => have.has(id) ? from()[v.lua.db + "/" + id] : null;
    let er = null, erBad = false;
    function loadEr() { erBad = false; NEaglerinth.list().then(a => { er = a; }, e => { console.warn("[mods]", e); erBad = true; }).then(() => { if (here()) paint(); }); }
    function paint() {
      const word = q.value.trim().toLowerCase(), hit = m => !word || (m.name + " " + m.text + " " + (m.by || "")).toLowerCase().includes(word);
      const yours = [...have.values()].filter(m => !OURS.some(o => o.id === m.id)).map(m => Object.assign(m, where(m.id))), got = new Set(yours.map(m => m.eid)), on = [...have.values()].filter(m => m.on).length;
      $("#lmN", body).textContent = on ? `${on} mod${on === 1 ? "" : "s"} on` : "No mods on";
      const a = asking && asking.meta;
      const mods = yours.filter(hit).map(m => row(m, PLUG, m.on, true)).join("") + OURS.filter(hit).map(m => row(m, m.ico, !!(have.get(m.id) || {}).on)).join("");
      const more = er ? er.map((m, i) => hit(m) ? theirRow(m, i, got.has(m.eid)) : "").join("") : "";
      const rows = mods + more + (erBad ? `<div class="mempty"><b>Couldn't reach Eaglerinth</b>Its mods can't be shown right now. Check your internet, then try again.<div class="md-go"><button type="button" class="btn" data-again>Try again</button></div></div>` : !er ? '<p class="md-src">Loading mods from Eaglerinth…</p>' : "");
      list.innerHTML = (a ? `<div class="mrow md lm-ask"><span class="ico">${PLUG}</span><span class="t"><b>Add ${esc(a.name)}?</b><small>${esc(a.description)}</small>
          <small class="lm-trust">Only add mods from people you trust. Mods run code inside the game.${a.permissions.length ? ` This one asks to ${esc(and(a.permissions.map(p => ASKS[p] || "use: " + p)))}.` : ""}${have.has(a.id) ? " It replaces the one you have with the same id." : ""}</small></span>
          <span class="lm-do"><button type="button" class="btn" data-no>Cancel</button><button type="button" class="btn btn-acc" data-yes>Add mod</button></span></div>`
        : `<div class="mrow md"><span class="ico">${ICON.plus}</span><span class="t"><b>Add your own</b><small>Drop a Lua mod here, or choose one: a .zip or .lua file. For Fabric mods, use <button type="button" class="lm-live" data-live>${esc(live.name)}</button>.</small></span><button type="button" class="btn md-play" data-pick>Choose a file</button></div>`)
        + (rows || `<div class="mempty"><b>No mods match that</b>Try another word.</div>`)
        + (more ? `<p class="md-src">The rest are from <a href="${NEaglerinth.SITE}" target="_blank" rel="noopener">Eaglerinth</a>, made by the people named on them. Nexus hasn't checked them, and some may not work in ${esc(v.short)}.</p>` : "");
    }
    /* one change at a time, then the list as the game now has it */
    async function change(fn, msg) {
      if (busy) return false; busy = true;
      let ok = false;
      try { await fn(); ok = true; said(msg); } catch (e) { fail(e); }
      try { have = await installed(v); } catch (e) { console.warn("[mods]", e); }
      busy = false;
      if (here()) paint();
      return ok;
    }
    async function take(f) {
      if (!f || busy) return;
      try {
        if (f.size > MAX) throw nice("That mod is too big. The games take mods up to 64 MB.");
        const mod = await read(f.name, new Uint8Array(await f.arrayBuffer()));
        if (!here()) return;
        asking = mod; q.value = ""; paint(); list.scrollTop = 0; $("[data-yes]", list).focus();
      } catch (e) { fail(e); }
    }
    const add = mod => change(async () => { await install(v, mod); mark(v, mod.meta.id, mod.from); }, mod.meta.name + " is added and on");
    async function takeEr(m, b) {
      if (busy) return;
      if ([...have.keys()].some(id => (where(id) || {}).eid === m.eid)) { toast(m.name + " is already added"); return; }
      busy = true; b.textContent = "Adding…";
      let mod; try { mod = await theirs(m); } catch (e) { fail(e.nice ? e : nice(`Couldn't get ${m.name} from Eaglerinth. Try again.`)); }
      busy = false;
      if (!here()) return;
      if (mod && !mod.meta.permissions.length && !have.has(mod.meta.id)) { await add(mod); return; }
      if (mod) asking = mod;
      paint();
      if (mod) { list.scrollTop = 0; $("[data-yes]", list).focus(); }
    }
    q.oninput = paint;
    list.onchange = async e => {
      const r = e.target.closest(".lm"); if (!r) return;
      const id = r.dataset.id, on = e.target.checked, m = OURS.find(o => o.id === id), name = (m || have.get(id)).name;
      if (busy) { e.target.checked = !on; return; }
      await change(async () => on && m ? install(v, await ours(m)) : turn(v, id, on), `${name} is ${on ? "on" : "off"}`);
      if (here()) { const box = $$(".lm", list).find(x => x.dataset.id === id); if (box) $("input", box).focus(); }
    };
    list.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return;
      if ("live" in b.dataset) goTo(live.id);
      else if ("pick" in b.dataset) { const i = document.createElement("input"); i.type = "file"; i.accept = ".zip,.lua"; i.onchange = () => take(i.files[0]); i.click(); }
      else if ("er" in b.dataset) takeEr(er[b.dataset.er], b);
      else if ("again" in b.dataset) { erBad = false; paint(); loadEr(); }
      else if ("no" in b.dataset) { asking = null; paint(); }
      else if ("yes" in b.dataset) { const mod = asking; if (busy) return; asking = null; if (!await add(mod) && here()) { asking = mod; paint(); } }
      else if ("del" in b.dataset) { const m = have.get(b.closest(".lm").dataset.id); if (confirm(`Remove ${m.name}? Its settings go too.`)) change(async () => { await remove(v, m.id); mark(v, m.id); }, m.name + " is removed"); }
    };
    dropOn(list, take);
    try {
      have = await installed(v);
      /* a newer copy of a mod that's on */
      const old = OURS.filter(m => (have.get(m.id) || {}).on && have.get(m.id).version !== m.version);
      for (const m of old) await install(v, await ours(m)).catch(e => console.warn("[mods]", e));
      if (here()) { paint(); loadEr(); }
    } catch (e) {
      console.warn("[mods]", e);
      if (here()) { $("#lmN", body).textContent = ""; list.innerHTML = `<div class="mempty"><b>Couldn't open this version's mods</b>Private windows often block this, so try a normal one.</div>`; }
    }
  }

  window.NLua = {tab, count, tidy, files, folders, nice, and, PLUG, elsewhere, running, dropOn, _test: {read, install, installed, turn, remove, ours, theirs, OURS}};
})();
