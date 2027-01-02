/* ============================================================
   EAGLERCRAFT NEXUS: Java mods (Fabric), in the Mods tab of Chromium Live Mods.
   That game runs real Fabric .jar files and keeps them in the same browser storage as the worlds: live-mods/<file>.jar for the
   ones it loads when it starts, live-mods/disabled/<file>.jar for the ones that are off. This tab puts them there.
   The list comes from Modrinth, like the data packs' (browse() in js/mods.js); Nexus keeps no copies. A mod from it is saved as
   <its Modrinth name>.jar, which is how the list knows it's been added. The game gets the libraries a mod needs by itself.
   `live` in js/versions.js: db: the game's storage. mc: its Minecraft version.
   ============================================================ */
(function () {
  const {$, $$, esc, toast, ICON} = window.N, {files, folders, nice, and, PLUG} = NLua;
  const ON = "live-mods/", OFF = ON + "disabled/", MAX = 64 * 1048576;
  const CATS = [["", "All"], ["utility", "Utility"], ["optimization", "Optimization"], ["decoration", "Decoration"], ["equipment", "Equipment"], ["adventure", "Adventure"], ["mobs", "Mobs"], ["game-mechanics", "Game mechanics"], ["management", "Management"], ["food", "Food"], ["magic", "Magic"], ["technology", "Technology"]];
  const KIND = {word: "mod", page: "mod", mc: v => v.live.mc, cats: CATS, cat: "", sort: "relevance", filters: false,
    facets: v => [["project_type:mod"], ["categories:fabric"], ["versions:" + v.live.mc], ["client_side:required", "client_side:optional"], ["categories!=library"]]};

  /* what the mod says about itself */
  async function about(data) {
    const all = await NMods.unzip(data.slice().buffer, /^(fabric\.mod\.json|META-INF\/(neoforge\.)?mods\.toml)$/, MAX), f = all.get("fabric.mod.json");
    if (!f) throw nice(all.size ? "That's a Forge mod. Chromium only runs Fabric mods." : "That file isn't a Fabric mod.");
    /* some have line breaks inside their text, which JSON doesn't allow */
    const m = JSON.parse(new TextDecoder().decode(f).replace(/^\uFEFF/, "").replace(/[\u0000-\u001f]/g, " "));
    return {name: String(m.name || m.id || ""), text: String(m.description || ""), by: and((Array.isArray(m.authors) ? m.authors : []).map(a => String(a && a.name || a)).slice(0, 3))};
  }
  /* [{file, on, name, text, by}] */
  async function installed(v) {
    const jars = await files(v, false, async io => { const a = []; for (const k of await io.under(ON)) if (/\.jar$/i.test(k)) a.push([k, await io.get(k)]); return a; });
    const out = [];
    for (const [k, d] of jars) {
      const file = k.split("/").pop(); let m = {}; try { m = await about(d); } catch (e) { console.warn("[mods]", k, e); }
      out.push({file, on: !k.startsWith(OFF), name: m.name || file, text: m.text || "", by: m.by || ""});
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  const count = v => files(v, false, async io => (await io.under(ON)).filter(k => /\.jar$/i.test(k) && !k.startsWith(OFF)).length);
  const install = (v, file, data) => files(v, true, async io => { await folders(io, ON); await io.put(ON + file, data); await io.del(OFF + file); });
  const turn = (v, file, on) => files(v, true, async io => {
    const from = (on ? OFF : ON) + file, d = await io.get(from); if (!d) return;
    await folders(io, on ? ON : OFF); await io.put((on ? ON : OFF) + file, d); await io.del(from);
  });
  const remove = (v, file) => files(v, true, async io => { await io.del(ON + file); await io.del(OFF + file); });

  const INSIDE = new Set(["sodium", "modmenu", "entityculling"]); // the game has its own of these, and refuses a second one
  const jarOf = hit => hit.slug + ".jar";
  async function download(hit, v) {
    const all = await NMods.get(`project/${encodeURIComponent(hit.project_id)}/version?loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([v.live.mc]))}`);
    const ver = all.find(x => x.version_type === "release") || all[0], f = ver && (ver.files.find(x => x.primary) || ver.files[0]);
    if (!f) throw nice(`This mod isn't out for ${v.live.mc}.`);
    if (f.size > MAX) throw nice("This mod is too big to load in the browser.");
    const r = await fetch(f.url); if (!r.ok) throw new Error("HTTP " + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }

  function tab(v, body) {
    if (NLua.elsewhere(v, body)) return;
    let have = [], busy = false, redraw = () => {};
    const top = () => $("#mdTop", body), here = () => !!top();
    const fail = e => { console.warn("[mods]", e); toast(e.nice ? e.message : "Couldn't change your mods. Check your internet and try again."); };
    const said = s => toast(NLua.running(v, "live") ? s + ". Quit the game and start it again to see it" : s);
    function paint() {
      top().innerHTML = `<div class="mrow md"><span class="ico">${ICON.plus}</span><span class="t"><b>Add your own</b><small>Drop a Fabric mod for ${esc(v.live.mc)} here, or choose one: a .jar file. Only add mods from people you trust.</small></span><button type="button" class="btn jm-pick">Choose a file</button></div>`
        + have.map((m, i) => `<div class="mrow md lm" data-i="${i}"><span class="ico">${PLUG}</span><span class="t"><b>${esc(m.name)}</b><small>${esc(m.text || "No description")}</small>${m.by ? `<small class="md-by">By <b>${esc(m.by)}</b></small>` : ""}</span>
          <button type="button" class="sq" data-del title="Remove" aria-label="Remove ${esc(m.name)}">${ICON.trash}</button>
          <label class="ck">${m.on ? "On" : "Off"} <input type="checkbox" aria-label="${esc(m.name)}" ${m.on ? "checked" : ""}></label></div>`).join("");
      redraw();
    }
    async function change(fn, msg) {
      if (busy) { toast("Another mod is still being added"); return; }
      busy = true;
      try { await fn(); said(msg); } catch (e) { fail(e); }
      try { have = await installed(v); } catch (e) { console.warn("[mods]", e); }
      busy = false;
      if (here()) paint();
    }
    async function take(f) {
      if (!f) return;
      try {
        if (!/\.jar$/i.test(f.name)) throw nice("Pick a Fabric mod: a .jar file.");
        if (f.size > MAX) throw nice("That mod is too big to load in the browser.");
        const d = new Uint8Array(await f.arrayBuffer()); let m;
        try { m = await about(d); } catch (e) { throw e.nice && !/data pack/.test(e.message) ? e : nice("Nexus can't read that file. It may be broken."); }
        await change(() => install(v, f.name.replace(/[^A-Za-z0-9_.+-]/g, "_"), d), m.name + " is added and on");
      } catch (e) { fail(e); }
    }
    const added = hit => have.some(m => m.file === jarOf(hit));
    redraw = NMods.browse(v, body, Object.assign(KIND, {
      bar: `<button type="button" class="btn btn-acc" id="jmPlay">Play</button>`,
      note: "Add mods, then press Play. <b>Not every mod works:</b> Chromium's Live Mods is in beta. In the game, Mods > Live Mods shows which ones are running.",
      button: hit => INSIDE.has(hit.slug) ? "Built in" : added(hit) ? "Added" : "Add mod",
      act: async (hit, b) => {
        if (INSIDE.has(hit.slug)) { toast(hit.title + " is already in the game"); return; }
        if (added(hit)) { toast(hit.title + " is already added"); return; }
        if (!busy) b.textContent = "Downloading…";
        await change(async () => install(v, jarOf(hit), await download(hit, v)), hit.title + " is added and on");
      }
    }));
    $("#jmPlay", body).onclick = () => { N.closeModal(); NGame.launch(v.id, ""); };
    const box = top();
    box.onchange = async e => { const r = e.target.closest(".lm"); if (!r) return; const m = have[r.dataset.i], on = e.target.checked; if (busy) { e.target.checked = !on; return; } await change(() => turn(v, m.file, on), `${m.name} is ${on ? "on" : "off"}`); const again = have.findIndex(x => x.file === m.file); if (here() && again >= 0) $(`.lm[data-i="${again}"] input`, box).focus(); };
    box.onclick = e => {
      if (e.target.closest(".jm-pick")) { const i = document.createElement("input"); i.type = "file"; i.accept = ".jar"; i.onchange = () => take(i.files[0]); i.click(); }
      else if (e.target.closest("[data-del]")) { const m = have[e.target.closest(".lm").dataset.i]; if (confirm(`Remove ${m.name}?`)) change(() => remove(v, m.file), m.name + " is removed"); }
    };
    NLua.dropOn($(".mlist", body), take);
    paint();
    installed(v).then(x => { have = x; if (here()) paint(); }).catch(e => { console.warn("[mods]", e); });
  }

  window.NJava = {tab, count, _test: {installed, install, turn, remove, about}};
})();
