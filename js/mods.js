/* ============================================================
   EAGLERCRAFT NEXUS: data packs, in the Mods tab of a version's settings (versionSettings in js/app.js).
   The list and the packs come straight from Modrinth (modrinth.com) to the player's browser; Nexus keeps no copies.
   Only versions with `packs` in js/versions.js can load them. Play gets the pack (and the packs it needs), sorts out which
   of its files this Minecraft version uses, saves that in the "nexus-mods-v1" cache, and starts the game with ?nxMod=;
   js/modgame.js, in the game's page, puts them into the game.
   ============================================================ */
(function () {
  const {$, $$, esc, toast, ICON} = window.N;
  const API = "https://api.modrinth.com/v2/", CACHE = "nexus-mods-v1", KEEP = 10, PAGE = 20, MAX = 200 * 1048576;
  const nice = m => Object.assign(new Error(m), {nice: true});
  const get = async (path, signal) => { const r = await fetch(API + path, {signal}); if (!r.ok) throw new Error("Modrinth: HTTP " + r.status); return r.json(); };
  const short = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n);
  /* Modrinth's license ids: "MIT", "LicenseRef-All-Rights-Reserved"... */
  const license = id => !id || /unknown/i.test(id) ? "License not given" : /all-rights-reserved|^arr$/i.test(id) ? "All rights reserved" : id.replace(/^LicenseRef-/, "").replace(/-/g, " ");

  /* ---------- zip ---------- */
  async function unzip(buf) {
    const d = new Uint8Array(buf), v = new DataView(buf), out = new Map();
    let e = d.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw nice("This mod's file isn't a zip Nexus can read.");
    let p = v.getUint32(e + 16, true), total = 0;
    for (let n = v.getUint16(e + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl)).replace(/\\/g, "/");
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (name.endsWith("/") || !/^pack\.mcmeta$|(^|\/)data\//.test(name)) continue;
      if ((total += full) > MAX) throw nice("This mod is too big to load in the browser.");
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = d.subarray(from, from + size);
      if (how !== 0 && how !== 8) throw nice("This mod's file isn't a zip Nexus can read.");
      out.set(name, how ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : raw);
    }
    return out;
  }

  /* ---------- which of a pack's files this version uses ----------
     An overlay is a folder that replaces some files for a range of pack formats: 15, [15, 20], {min_inclusive, max_inclusive},
     or min_format / max_format (a number or [major, minor]). Later ones win. */
  const major = x => Array.isArray(x) ? x[0] : x;
  function covers(o, fmt) {
    if (o.min_format != null || o.max_format != null) return fmt >= major(o.min_format ?? 0) && fmt <= major(o.max_format ?? Infinity);
    const f = o.formats;
    if (f == null) return false;
    if (typeof f === "number") return f === fmt;
    const [a, b] = Array.isArray(f) ? f : [f.min_inclusive, f.max_inclusive];
    return fmt >= a && fmt <= b;
  }
  const json = b => JSON.parse(new TextDecoder().decode(b).replace(/^\uFEFF/, ""));
  function choose(zip, fmt) {
    const meta = zip.get("pack.mcmeta"); let m = {};
    if (!meta) throw nice("This mod's file has no data pack in it.");
    try { m = json(meta); } catch (e) { console.warn("[mods] pack.mcmeta", e); }
    const dirs = ["", ...((m.overlays && m.overlays.entries) || []).filter(o => covers(o, fmt)).map(o => o.directory + "/")];
    const files = new Map();
    for (const dir of dirs) for (const [name, data] of zip) if (name.startsWith(dir + "data/")) files.set(name.slice(dir.length), data);
    return {files, block: (m.filter && m.filter.block) || []};
  }
  /* several packs as one: tags add up, anything else comes from the last pack that has it */
  function join(packs) {
    const files = new Map(), block = [];
    for (const k of packs) {
      block.push(...k.block);
      for (const [name, data] of k.files) {
        if (files.has(name) && /^data\/[^/]+\/tags\//.test(name)) try {
          const a = json(files.get(name)), b = json(data);
          if (!b.replace) { files.set(name, new TextEncoder().encode(JSON.stringify({replace: a.replace, values: [...a.values, ...b.values]}))); continue; }
        } catch (e) {}
        files.set(name, data);
      }
    }
    return {files, block};
  }

  /* ---------- getting a mod ready. Returns its key for ?nxMod= ---------- */
  async function newest(project, packs, signal) {
    const all = await get(`project/${encodeURIComponent(project)}/version?loaders=${encodeURIComponent('["datapack"]')}&game_versions=${encodeURIComponent(JSON.stringify([packs.mc]))}`, signal);
    return all.find(x => x.version_type === "release") || all[0] || null;
  }
  async function prepare(hit, v, say, signal) {
    const found = [], seen = new Set();
    const collect = async (id, depth) => {
      if (seen.has(id)) return; seen.add(id);
      const ver = await newest(id, v.packs, signal);
      if (!ver) throw nice(depth ? `This mod needs another mod that isn't out for ${v.packs.mc}.` : `This mod has no data pack for ${v.packs.mc}.`);
      if (depth < 4) for (const d of ver.dependencies || []) if (d.dependency_type === "required" && d.project_id) await collect(d.project_id, depth + 1);
      found.push(ver);  /* after the packs it needs, so its files win */
    };
    say("Looking it up…");
    await collect(hit.project_id, 0);
    const key = [hit.project_id, v.packs.mc, ...found.map(x => x.id)].join("~"), url = location.origin + "/nexus-mod/" + key;
    const c = await caches.open(CACHE);
    if (await c.match(url)) return key;
    const packs = [];
    for (const ver of found) {
      const f = ver.files.find(x => x.primary && /\.zip$/i.test(x.filename)) || ver.files.find(x => /\.zip$/i.test(x.filename)) || ver.files.find(x => x.primary) || ver.files[0];
      if (!f) throw nice("This mod has no file to download.");
      if (f.size > MAX) throw nice("This mod is too big to load in the browser.");
      say(`Downloading ${N.mb(f.size)}…`);
      const r = await fetch(f.url, {signal}); if (!r.ok) throw new Error("HTTP " + r.status);
      packs.push(choose(await unzip(await r.arrayBuffer()), v.packs.format));
    }
    const {files, block} = join(packs);
    if (!files.size) throw nice(`This mod has nothing in it that ${v.packs.mc} can use.`);
    const head = new TextEncoder().encode(JSON.stringify({files: [...files].map(([n, d]) => [n, d.length]), block, scripts: [...files.keys()].some(n => /^data\/[^/]+\/function\/.+\.mcfunction$/.test(n))}));
    const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length);
    for (const old of (await c.keys()).slice(0, 1 - KEEP)) await c.delete(old);
    await c.put(url, new Response(new Blob([len, head, ...files.values()])));
    return key;
  }

  /* ---------- the tab ---------- */
  const CATS = [["", "All"], ["adventure", "Adventure"], ["worldgen", "World generation"], ["mobs", "Mobs"], ["equipment", "Equipment"], ["game-mechanics", "Game mechanics"], ["magic", "Magic"], ["decoration", "Decoration"], ["food", "Food"], ["storage", "Storage"], ["utility", "Utility"], ["minigame", "Minigames"]];
  const SORTS = [["relevance", "Popular"], ["newest", "New"], ["updated", "Recently updated"]];
  let busy = null, cat = "", sort = "relevance", filters = false;

  function tab(v, body) {
    const can = window.ALL_VERSIONS.filter(x => x.packs);
    if (!v.packs) {
      body.innerHTML = `<div class="mlist"><div class="mempty"><b>${esc(v.short)} can't load mods from here</b>Data packs work in ${can.map(x => esc(x.short)).join(" and ")}.
        <div class="md-go">${can.map(x => `<button type="button" class="btn" data-ver="${esc(x.id)}">Mods for ${esc(x.short)}</button>`).join("")}</div></div></div>`;
      $$("[data-ver]", body).forEach(b => b.onclick = () => { const s = $("#msVer"); s.value = b.dataset.ver; s.onchange({target: s}); });
      return;
    }
    const chips = (list, on, k) => list.map(([id, name]) => `<button type="button" data-${k}="${id}" class="${id === on ? "on" : ""}" aria-pressed="${id === on}">${name}</button>`).join("");
    body.innerHTML = `<div class="mbar"><label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="Find a mod…" id="mdQ" aria-label="Find a mod" spellcheck="false" autocomplete="off"></label><span class="fill"></span>
        <button type="button" class="sq" id="mdF" title="Filter" aria-label="Filter" aria-expanded="${filters}">${ICON.filter}</button></div>
      <div class="md-filt" id="mdFilt" ${filters ? "" : "hidden"}><div class="chips chips-s">${chips(SORTS, sort, "sort")}</div><div class="chips chips-s">${chips(CATS, cat, "cat")}</div></div>
      <p class="mhint" id="mdN" role="status">Loading mods…</p>
      <div class="mlist md-list"><div id="mdL"></div><button type="button" class="btn md-more" id="mdMore" hidden>Show more</button>
      <p class="md-src">These are data packs from <a href="https://modrinth.com/datapacks" target="_blank" rel="noopener">Modrinth</a>, made by the people named on them. Forge and Fabric mods can't run in Eaglercraft.</p></div>`;
    const list = $("#mdL", body), count = $("#mdN", body), more = $("#mdMore", body), q = $("#mdQ", body);
    let hits = [], ctl = null, wait;
    async function search(next) {
      if (ctl) ctl.abort();
      const me = ctl = new AbortController();
      more.disabled = true;
      if (!next) { hits = []; list.innerHTML = ""; more.hidden = true; count.textContent = "Loading mods…"; }
      const facets = [["project_type:datapack"], ["versions:" + v.packs.mc]]; if (cat) facets.push(["categories:" + cat]);
      try {
        const r = await get("search?" + new URLSearchParams({query: q.value.trim(), facets: JSON.stringify(facets), index: sort, limit: PAGE, offset: hits.length}), me.signal);
        if (ctl !== me || !list.isConnected) return;
        const from = hits.length; hits.push(...r.hits);
        count.textContent = r.total_hits ? `${r.total_hits.toLocaleString("en")} mod${r.total_hits === 1 ? "" : "s"} for ${v.packs.mc}` : "0 mods found";
        if (!r.total_hits) list.innerHTML = `<div class="mempty"><b>No mods match that</b>Try another word or filter.</div>`;
        list.insertAdjacentHTML("beforeend", r.hits.map((h, i) => `<div class="mrow md">
          ${/^https:\/\//.test(h.icon_url || "") ? `<img class="ico" src="${esc(h.icon_url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="ico">${ICON.plus}</span>`}
          <span class="t"><b><a href="https://modrinth.com/datapack/${encodeURIComponent(h.slug || h.project_id)}" target="_blank" rel="noopener" title="Open on Modrinth">${esc(h.title)}</a></b><small>${esc(h.description)}</small>
          <small class="md-by">By <b>${esc(h.author)}</b> · ${esc(license(h.license))} · ${short(h.downloads)} downloads</small></span>
          <button type="button" class="btn md-play" data-i="${from + i}">Play with this mod</button></div>`).join(""));
        more.hidden = hits.length >= r.total_hits;
      } catch (e) {
        if (me.signal.aborted || !list.isConnected) return;
        console.warn("[mods]", e);
        count.textContent = "";
        if (hits.length) toast("Couldn't load more mods. Try again.");
        else { list.innerHTML = `<div class="mempty"><b>Couldn't reach Modrinth</b>Check your internet, then try again. Some ad blockers and school networks block it.<div class="md-go"><button type="button" class="btn">Try again</button></div></div>`; $("button", list).onclick = () => search(); }
      }
      more.disabled = false;
    }
    q.oninput = () => { clearTimeout(wait); wait = setTimeout(search, 300); };
    more.onclick = () => search(true);
    $("#mdF", body).onclick = e => { filters = !filters; $("#mdFilt", body).hidden = !filters; e.currentTarget.setAttribute("aria-expanded", filters); };
    $("#mdFilt", body).onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      if ("sort" in b.dataset) sort = b.dataset.sort; else cat = b.dataset.cat;
      $$("button", b.parentNode).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
      search();
    };
    list.onclick = e => { const b = e.target.closest(".md-play"); if (b) play(hits[b.dataset.i], v, b); };
    search();
  }

  async function play(hit, v, btn) {
    if (busy) { toast("A mod is already loading"); return; }
    busy = hit; btn.disabled = true;
    const was = btn.textContent, say = s => { btn.textContent = s; };
    try {
      if (!await NGames.ready()) throw nice("Mods can't load in this browser window. Private windows often block them, so try a normal one.");
      const key = await prepare(hit, v, say);
      /* closed the settings while it was loading: they changed their mind */
      if (!btn.isConnected) return;
      N.closeModal();
      NGame.launch(v.id, "", {mod: {key, name: hit.title}});
    } catch (e) {
      console.warn("[mods]", e);
      toast(e.nice ? e.message : "Couldn't load that mod. Check your internet and try again.");
    } finally { busy = null; btn.disabled = false; say(was); }
  }

  window.NMods = {tab, clear: () => window.caches ? caches.delete(CACHE) : null, _test: {unzip, choose, join, covers}};
})();
