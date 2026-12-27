/* ============================================================
   EAGLERCRAFT NEXUS: the Locker. Your skin library (localStorage "nexus.skins"), the 3D preview, uploads,
   favorites, and the username. Picking a skin calls FSkins.setSkin, which writes it into every game profile.
   ============================================================ */
(function () {
  const {$, $$, esc, load, save, ago, ICON, toast, openModal, closeModal, setName} = window.N;
  const F = window.FSkins;
  const LIB = "nexus.skins";
  const lib = () => load(LIB, []);
  const setLib = l => { try { localStorage.setItem(LIB, JSON.stringify(l)); return true; } catch (e) { toast("Your browser's storage is full. Delete a few skins first."); return false; } };
  const STARTERS = [["steve", "Steve", 0], ["alex", "Alex", 1], ["ari", "Ari", 1], ["efe", "Efe", 1], ["kai", "Kai", 1], ["makena", "Makena", 1], ["noor", "Noor", 1], ["sunny", "Sunny", 0], ["zuri", "Zuri", 0]];

  /* ---------- 2D front view (16x32) ---------- */
  function drawFront(cv, img, slim) {
    cv.width = 16; cv.height = 32;
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 16, 32);
    const a = slim ? 3 : 4, d = (sx, sy, w, h, dx, dy) => g.drawImage(img, sx, sy, w, h, dx, dy, w, h);
    d(8, 8, 8, 8, 4, 0); d(20, 20, 8, 12, 4, 8);
    d(44, 20, a, 12, 4 - a, 8); d(36, 52, a, 12, 12, 8);
    d(4, 20, 4, 12, 4, 20); d(20, 52, 4, 12, 8, 20);
    d(40, 8, 8, 8, 4, 0); d(20, 36, 8, 12, 4, 8); d(44, 36, a, 12, 4 - a, 8); d(52, 52, a, 12, 12, 8); d(4, 36, 4, 12, 4, 20); d(4, 52, 4, 12, 8, 20);
  }
  const imgOf = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That file isn't a picture")); i.src = src; });
  /* slim (3px) arm skins leave x 54-55 of the right arm's back empty */
  function isSlim(c) { const px = c.getContext("2d").getImageData(54, 20, 2, 12).data; for (let i = 3; i < px.length; i += 4) if (px[i]) return false; return true; }

  /* ---------- 3D viewer ---------- */
  /* the 3D viewer (~470 KB) loads the first time the Skins page opens, not with the launcher,
     and stops drawing while another page is showing */
  let viewer = null, walk = false, svLoad = null;
  const loadViewer = () => svLoad || (svLoad = new Promise((ok, no) => {
    if (window.skinview3d) return ok();
    const s = document.createElement("script"); s.src = "vendor/skinview3d.bundle.js"; s.async = true;
    s.onload = ok; s.onerror = () => { svLoad = null; no(new Error("viewer didn't load")); };
    document.head.appendChild(s);
  }));
  function initViewer() {
    if (viewer) { viewer.renderPaused = false; return; }
    if (!window.skinview3d) { loadViewer().then(() => { if (location.hash.startsWith("#locker")) initViewer(); }, () => {}); return; }
    const box = $("#lkView"), cv = $("#lkCanvas");
    viewer = new skinview3d.SkinViewer({canvas: cv, width: box.clientWidth || 400, height: box.clientHeight || 500});
    viewer.background = null; viewer.playerObject.rotation.y = -0.45; viewer.fov = 40; viewer.zoom = 0.7;
    viewer.controls.enableZoom = false;
    viewer.autoRotate = false;
    new ResizeObserver(() => { if (box.clientWidth) viewer.setSize(box.clientWidth, box.clientHeight); }).observe(box);
    showCurrent();
  }
  function showCurrent() {
    const rec = F.saved();
    const src = rec ? rec.png : "images/skins/steve.png";
    if (viewer) viewer.loadSkin(src, {model: rec && rec.slim ? "slim" : "default"});
  }

  /* ---------- use a skin ---------- */
  async function use(canvas, opt, msg) {
    const rec = await F.setSkin(canvas, {slim: !!opt.slim, name: opt.name || ""});
    const l = lib();
    let it = opt.id ? l.find(x => x.id === opt.id) : l.find(x => x.png === rec.png);
    if (it) { it.slim = !!opt.slim; it.used = Date.now(); }
    else { it = {id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: opt.name || "unnamed-" + (l.length + 1), png: rec.png, slim: !!opt.slim, at: Date.now(), used: Date.now(), fav: false}; l.unshift(it); }
    setLib(l);
    showCurrent(); paint(); N.paintMe();
    if (msg) toast(msg);
  }

  /* ---------- rows ---------- */
  const page = {fav: 0, lat: 0};
  function card(it, cur) {
    return `<div class="sk ${cur ? "cur" : ""}" data-id="${esc(it.id)}" title="Use ${esc(it.name)}"><span class="star ${it.fav ? "on" : ""}" data-star>★</span><button class="del" data-del title="Delete">${ICON.trash}</button>
      <canvas data-png="${esc(it.id)}"></canvas><span class="nm"><span>${esc(it.name)}</span><span>${esc(short(it.at))}</span></span></div>`;
  }
  const short = t => { const d = Math.floor((Date.now() - t) / 86400000); return d < 1 ? "today" : d + "d"; };
  function row(el, items, per, key) {
    const pages = Math.max(1, Math.ceil(items.length / per)); page[key] = Math.min(page[key], pages - 1);
    const cur = F.saved();
    const vis = items.slice(page[key] * per, page[key] * per + per);
    el.innerHTML = vis.map(it => card(it, cur && cur.png === it.png)).join("") + Array.from({length: per - vis.length}, () => `<div class="sk blank"><span class="nm"><span></span><span>-</span></span></div>`).join("");
    el.querySelectorAll("canvas[data-png]").forEach(async cv => { const it = items.find(x => x.id === cv.dataset.png); try { drawFront(cv, await imgOf(it.png), it.slim); } catch (e) {} });
  }
  function paint() {
    const l = lib();
    row($("#lkFav"), l.filter(x => x.fav), innerWidth < 980 ? 2 : 4, "fav");
    row($("#lkLatest"), [...l].sort((a, b) => (b.used || b.at) - (a.used || a.at)), innerWidth < 980 ? 2 : innerWidth < 1350 ? 4 : 6, "lat");
    $("#lkName").value = N.S.name;
    $("#lkSync").innerHTML = `${ICON.cloud.replace("<svg", '<svg style="width:17px;height:17px"')}Your username and skin are put into every version before it starts`;
    const rec = F.saved(); $("#lkModel").title = "Model: " + (rec && rec.slim ? "Slim" : "Wide") + " (click to switch)";
  }
  $$(".pg").forEach(b => b.onclick = () => { page[b.dataset.pg] += +b.dataset.d; if (page[b.dataset.pg] < 0) page[b.dataset.pg] = 0; paint(); });
  const rowClick = async e => {
    const c = e.target.closest(".sk[data-id]"); if (!c) return;
    const l = lib(), it = l.find(x => x.id === c.dataset.id); if (!it) return;
    if (e.target.closest("[data-star]")) { it.fav = !it.fav; setLib(l); paint(); return; }
    if (e.target.closest("[data-del]")) {
      setLib(l.filter(x => x !== it));
      const cur = F.saved(); if (cur && cur.png === it.png) { await F.clearSkin(); showCurrent(); N.paintMe(); toast("Skin deleted. Games go back to their default skin."); } else toast("Skin deleted");
      paint(); return;
    }
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"); g.drawImage(await imgOf(it.png), 0, 0);
    use(cv, {slim: it.slim, name: it.name, id: it.id}, `Now wearing ${it.name}`);
  };
  $("#lkFav").onclick = rowClick; $("#lkLatest").onclick = rowClick;

  /* ---------- upload ---------- */
  function uploadPopup(file) {
    const fr = new FileReader();
    fr.onload = async () => {
      let c; try { c = F.to64(await imgOf(fr.result)); } catch (err) { toast(err.message || "Couldn't open that skin"); return; }
      let slim = isSlim(c);
      const box = openModal(`<div class="up-pop up-skin"><button class="modal-x" data-close>${ICON.x}</button>
        <div class="up-prev"><canvas id="upCv"></canvas></div>
        <div class="up-f"><label>Name</label><input type="text" id="upName" maxlength="24" placeholder="unnamed-${lib().length + 1}" value="${esc(file.name.replace(/\.[^.]+$/, "").slice(0, 24))}">
          <label>File</label><input type="text" value="${esc(file.name)}" disabled>
          <label>Player Model</label>
          <div class="rr"><label class="radio"><input type="radio" name="upM" value="0" ${slim ? "" : "checked"}>Wide</label><label class="radio"><input type="radio" name="upM" value="1" ${slim ? "checked" : ""}>Slim</label>
          <button class="btn btn-green" id="upSave"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>Save</button></div></div></div>`);
      const prev = () => drawFront($("#upCv", box), c, slim); prev();
      box.querySelectorAll("input[name=upM]").forEach(r => r.onchange = () => { slim = r.value === "1"; prev(); });
      $("#upSave", box).onclick = () => { const nm = $("#upName", box).value.trim() || "unnamed-" + (lib().length + 1); closeModal(); use(c, {slim, name: nm}, "Skin saved"); };
    };
    fr.readAsDataURL(file);
  }
  $("#lkFile").onchange = e => { if (e.target.files[0]) uploadPopup(e.target.files[0]); e.target.value = ""; };
  const drop = $("#lkDrop");
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) uploadPopup(f); });

  /* ---------- from a Java player's name ---------- */
  $("#lkFetch").onsubmit = async e => {
    e.preventDefault();
    const name = $("#lkFetchName").value.trim(), btn = $("#lkFetch button");
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) { toast("Type a Minecraft Java player name"); return; }
    btn.disabled = true; btn.textContent = "Getting…";
    let img = null;
    for (const u of ["https://mc-heads.net/skin/", "https://minotar.net/skin/"]) {
      try { const r = await fetch(u + encodeURIComponent(name)); if (!r.ok) continue; img = await imgOf(URL.createObjectURL(await r.blob())); break; } catch (err) {}
    }
    btn.disabled = false; btn.textContent = "Get skin";
    if (!img) { toast("Couldn't find that player's skin"); return; }
    try { const c = F.to64(img); use(c, {slim: img.height === 64 && isSlim(c), name}, `Got ${name}'s skin`); $("#lkFetchName").value = ""; } catch (err) { toast(err.message); }
  };

  /* ---------- starters ---------- */
  $("#lkStarters").innerHTML = STARTERS.map(s => `<button type="button" data-s="${s[0]}" title="${s[1]}"><canvas></canvas></button>`).join("");
  STARTERS.forEach(async s => { try { drawFront($(`#lkStarters [data-s=${s[0]}] canvas`), await imgOf(`images/skins/${s[0]}.png`), !!s[2]); } catch (e) {} });
  $("#lkStarters").onclick = async e => {
    const b = e.target.closest("[data-s]"); if (!b) return;
    const s = STARTERS.find(x => x[0] === b.dataset.s);
    use(F.to64(await imgOf(`images/skins/${s[0]}.png`)), {slim: !!s[2], name: s[1]}, `${s[1]} skin saved`);
  };

  /* ---------- viewer buttons ---------- */
  $("#lkWalk").onclick = () => { if (!viewer) return; walk = !walk; viewer.animation = walk ? new skinview3d.WalkingAnimation() : null; $("#lkWalk").setAttribute("aria-pressed", walk); };
  $("#lkSpin").onclick = () => { if (viewer) viewer.autoRotate = !viewer.autoRotate; };
  $("#lkLayer").onclick = () => { if (!viewer) return; const on = $("#lkLayer").getAttribute("aria-pressed") !== "true"; viewer.playerObject.skin.setOuterLayerVisible(on); $("#lkLayer").setAttribute("aria-pressed", on); };
  $("#lkModel").onclick = async () => {
    const rec = F.saved(); if (!rec) { toast("Pick a skin first"); return; }
    const c = F.to64(await imgOf(rec.png)); const it = lib().find(x => x.png === rec.png);
    use(c, {slim: !rec.slim, name: rec.name, id: it && it.id}, "Model: " + (rec.slim ? "Wide" : "Slim"));
  };
  $("#lkDown").onclick = () => { const rec = F.saved(); const a = document.createElement("a"); a.href = rec ? rec.png : "images/skins/steve.png"; a.download = ((rec && rec.name) || "skin") + ".png"; a.click(); };

  /* ---------- username ---------- */
  const saveName = async () => { if (await setName($("#lkName").value.trim())) toast("Username saved"); };
  $("#lkNameSave").onclick = saveName;
  $("#lkName").onkeydown = e => { if (e.key === "Enter") saveName(); };

  /* the current skin is in the library too (e.g. one picked before the library existed) */
  F.ready.then(() => { const rec = F.saved(); if (rec && !lib().some(x => x.png === rec.png)) { const l = lib(); l.unshift({id: "cur" + rec.at, name: rec.name || "my-skin", png: rec.png, slim: rec.slim, at: rec.at, used: rec.at}); setLib(l); } });

  addEventListener("nexus:view", e => {
    if (e.detail === "locker") { paint(); initViewer(); showCurrent(); }
    else if (viewer) viewer.renderPaused = true;
  });
  addEventListener("nexus:profile", () => { if (location.hash.startsWith("#locker")) paint(); });
  if (location.hash.startsWith("#locker")) { paint(); initViewer(); }
})();
